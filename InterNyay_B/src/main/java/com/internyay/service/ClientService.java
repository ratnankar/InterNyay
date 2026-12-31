package com.internyay.service;

import com.internyay.util.ProfileImages;
import com.internyay.dto.ClientDto;
import com.internyay.dto.ClientRequest;
import com.internyay.entity.Case;
import com.internyay.entity.Client;
import com.internyay.entity.User;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.ClientRepository;
import com.internyay.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static com.internyay.util.Texts.emptyToNull;
import static com.internyay.util.Texts.trimToEmpty;

@Service
@RequiredArgsConstructor
public class ClientService {

    private final ClientRepository clientRepo;
    private final UserRepository userRepo;
    private final CaseRepository caseRepo;
    private final DocumentService documentService;

    public Page<ClientDto> list(
            Long userId,
            String search,
            String type,
            int page,
            int size
    ) {
        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by("name").ascending()
        );

        Client.ClientType clientType = parseClientType(type);

        return clientRepo
                .findByFilters(
                        userId,
                        emptyToNull(search),
                        clientType,
                        pageable
                )
                .map(ClientDto::from);
    }

    public ClientDto create(ClientRequest req, Long userId) {

        User user = userRepo.getReferenceById(userId);

        Client.ClientType clientType =
                parseClientType(req.getType());

        Client.CustomLabel customLabel =
                parseCustomLabel(req.getCustomLabel());

        String name = clean(req.getName());
        String relationName = clean(req.getRelationName());

        Client existing = findDuplicate(userId, name, relationName, null);
        if (existing != null) {
            throw new IllegalArgumentException(
                    "\"" + existing.getName() + "\" is already in your clients. Use that client instead of adding the same one again.");
        }

        Client client = Client.builder()
                .name(name)
                .relationType(relationName.isEmpty() ? null : emptyToNull(req.getRelationType()))
                .relationName(relationName.isEmpty() ? null : relationName)
                .otherNames(joinNames(req.getOtherNames(), name))
                .email(trimToEmpty(req.getEmail()))
                .whatsapp_phone(req.getWhatsappPhone())
                .additional_phone(req.getAdditionalPhone())
                .address(req.getAddress())
                .profilePicture(ProfileImages.check(req.getProfilePicture()))
                .type(clientType)
                .customLabel(customLabel)
                .user(user)
                .build();

        return ClientDto.from(clientRepo.save(client));
    }

    @Transactional
    public ClientDto update(
            Long id,
            ClientRequest req,
            Long userId
    ) {
        Client client = findOwned(id, userId);
        String oldName = client.getName();

        if (req.getName() != null && !req.getName().isBlank()) {
            client.setName(clean(req.getName()));
        }

        if (req.getRelationName() != null || req.getRelationType() != null) {
            String relName = req.getRelationName() != null ? clean(req.getRelationName()) : clean(client.getRelationName());
            client.setRelationName(relName.isEmpty() ? null : relName);
            client.setRelationType(relName.isEmpty() ? null : emptyToNull(req.getRelationType() != null ? req.getRelationType() : client.getRelationType()));
        }
        if (req.getOtherNames() != null) {
            client.setOtherNames(joinNames(req.getOtherNames(), client.getName()));
        }

        Client twin = findDuplicate(userId, client.getName(), clean(client.getRelationName()), client.getId());
        if (twin != null) {
            throw new IllegalArgumentException(
                    "\"" + twin.getName() + "\" is already in your clients with the same name.");
        }

        if (req.getEmail() != null) {
            client.setEmail(trimToEmpty(req.getEmail()));
        }

        if (req.getWhatsappPhone() != null) {
            client.setWhatsapp_phone(req.getWhatsappPhone());
        }

        if (req.getAdditionalPhone() != null) {
            client.setAdditional_phone(req.getAdditionalPhone());
        }

        if (req.getAddress() != null) {
            client.setAddress(req.getAddress());
        }

        if (req.getProfilePicture() != null) {
            client.setProfilePicture(ProfileImages.check(req.getProfilePicture()));
        }

        if (req.getType() != null) {
            client.setType(
                    parseClientType(req.getType())
            );
        }

        if (req.getCustomLabel() != null) {
            client.setCustomLabel(
                    parseCustomLabel(req.getCustomLabel())
            );
        }

        Client saved = clientRepo.save(client);

        renameInCaseTitles(saved, oldName, userId);

        return ClientDto.from(saved);
    }

    private void renameInCaseTitles(Client client, String oldName, Long userId) {
        String newName = client.getName();

        if (oldName == null || oldName.isBlank() || newName == null || oldName.equals(newName)) {
            return;
        }

        Pattern pattern = Pattern.compile(
                "(?<![\\p{L}\\p{N}])" + Pattern.quote(oldName) + "(?![\\p{L}\\p{N}])");

        for (Case c : caseRepo.findAllOfClient(userId, client.getId())) {
            if (c.getTitle() == null) continue;

            String updated = pattern.matcher(c.getTitle())
                    .replaceAll(Matcher.quoteReplacement(newName));

            if (!updated.equals(c.getTitle())) {
                c.setTitle(updated);
                caseRepo.save(c);
            }
        }
    }

    private String clean(String s) {
        return s == null ? "" : s.trim().replaceAll("\\s+", " ");
    }

    private Client findDuplicate(Long userId, String name, String relationName, Long ignoreId) {
        if (name == null || name.isBlank()) return null;
        for (Client c : clientRepo.findByUser_Id(userId)) {
            if (ignoreId != null && ignoreId.equals(c.getId())) continue;
            boolean sameName = clean(c.getName()).equalsIgnoreCase(name)
                    || ClientDto.splitNames(c.getOtherNames()).stream().anyMatch(n -> clean(n).equalsIgnoreCase(name));
            if (sameName && clean(c.getRelationName()).equalsIgnoreCase(relationName)) return c;
        }
        return null;
    }

    private String joinNames(List<String> names, String mainName) {
        if (names == null) return null;
        List<String> out = new java.util.ArrayList<>();
        for (String n : names) {
            String c = clean(n);
            if (c.isEmpty() || c.equalsIgnoreCase(mainName)) continue;
            if (out.stream().noneMatch(x -> x.equalsIgnoreCase(c))) out.add(c);
        }
        return out.isEmpty() ? null : String.join("\n", out);
    }

    @Transactional
    public void delete(Long id, Long userId) {
        Client client = findOwned(id, userId);

        long liveCases = caseRepo.countLiveCasesOfClient(id);
        if (liveCases > 0) {
            throw new IllegalArgumentException(
                    "This client still has " + liveCases + " case" + (liveCases == 1 ? "" : "s")
                            + ". Delete those cases first, then delete the client.");
        }

        List<Long> hidden = caseRepo.deletedCaseIdsOfClient(id);
        if (!hidden.isEmpty()) {
            caseRepo.releaseKeysAndUndelete(hidden);
            caseRepo.deleteAllById(hidden);
        }

        documentService.deleteAllForClient(id);

        clientRepo.delete(client);
    }

    private Client findOwned(Long id, Long userId) {
        Client client = clientRepo
                .findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Client not found")
                );

        if (!client.getUser().getId().equals(userId)) {
            throw new RuntimeException("Forbidden");
        }

        return client;
    }

    private Client.ClientType parseClientType(String value) {
        if (value == null || value.isBlank()) {
            return Client.ClientType.INDIVIDUAL;
        }

        return Client.ClientType.fromValue(value);
    }

    private Client.CustomLabel parseCustomLabel(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return Client.CustomLabel.fromValue(value);
    }
}
