package com.internyay.service;

import com.internyay.dto.OptionItemDto;
import com.internyay.dto.OptionItemRequest;
import com.internyay.entity.Client;
import com.internyay.entity.OptionItem;
import com.internyay.repository.OptionItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import static com.internyay.util.Texts.isBlank;

@Service
@RequiredArgsConstructor
public class OptionService {

    public static final String SEP = "||";

    public record ListInfo(String key, String title, boolean keyed, boolean cascade, boolean deletable) {}

    public static final List<ListInfo> LISTS = List.of(
            new ListInfo("CASE_RELIEF",          "Case relief / category",        false, true, true),
            new ListInfo("CASE_TYPE",            "Case type",                     false, true, true),
            new ListInfo("CLIENT_TYPE",          "Client type",                   true,  false, true),
            new ListInfo("CLIENT_LABEL",         "Client label",                  false, false, true),
            new ListInfo("CLIENT_SUBTYPE",       "Client role in a case",         false, false, true),
            new ListInfo("DOCUMENT_TYPE",        "Case document type",            false, false, true),
            new ListInfo("CLIENT_DOCUMENT_TYPE", "Client document type",          false, false, true),
            new ListInfo("MISC_APPLICATION_TYPE", "Misc. application type",       false, false, true),
            new ListInfo("SPECIALIZATION",       "Advocate specialization",       false, false, true),
            new ListInfo("CONTACT_CATEGORY",     "Contact Us topic",              false, false, true),
            new ListInfo("CONSUMER_PECUNIARY",   "Consumer claim value range",    true,  false, false),
            new ListInfo("DRT_AMOUNT",           "DRT claim amount range",        true,  false, false));

    private static final Map<String, ListInfo> BY_KEY = new LinkedHashMap<>();
    static { LISTS.forEach(l -> BY_KEY.put(l.key(), l)); }

    private final OptionItemRepository repo;

    @Transactional(readOnly = true)
    public Map<String, List<OptionItemDto>> publicOptions() {
        Map<String, List<OptionItemDto>> out = new LinkedHashMap<>();
        LISTS.forEach(l -> out.put(l.key(), new ArrayList<>()));

        repo.findAllByOrderByListKeyAscParentAscSortOrderAscIdAsc().stream()
                .filter(OptionItem::isEnabled)
                .forEach(o -> out.computeIfAbsent(o.getListKey(), k -> new ArrayList<>()).add(toDto(o)));
        return out;
    }

    @Transactional(readOnly = true)
    public List<OptionItemDto> all() {
        return repo.findAllByOrderByListKeyAscParentAscSortOrderAscIdAsc().stream().map(this::toDto).toList();
    }

    public List<ListInfo> lists() { return LISTS; }

    @Transactional
    public OptionItemDto create(OptionItemRequest req) {
        ListInfo info = BY_KEY.get(req.listKey);
        if (info == null) throw new IllegalArgumentException("Unknown list");
        boolean clientType = info.key().equals("CLIENT_TYPE");
        if (info.keyed() && !clientType) throw new IllegalArgumentException("Choices cannot be added to this list, only renamed");

        String label = req.label.trim();
        String value;
        if (clientType) {
            try { value = Client.ClientType.fromValue(label).getValue(); }
            catch (IllegalArgumentException e) { throw new IllegalArgumentException("Only the built-in client types can be added back"); }
        } else {
            value = isBlank(req.value) ? label : req.value.trim();
        }
        String parent = parentFor(info, req.parent);

        if (repo.existsByListKeyAndParentAndValueIgnoreCase(info.key(), parent, value)) {
            throw new IllegalArgumentException("\"" + value + "\" is already in this list");
        }

        int next = repo.findByListKeyAndParentOrderBySortOrderAscIdAsc(info.key(), parent).stream()
                .mapToInt(OptionItem::getSortOrder).max().orElse(-1) + 1;

        return toDto(repo.save(OptionItem.builder()
                .listKey(info.key()).parent(parent).value(value).label(label).sortOrder(next).build()));
    }

    @Transactional
    public OptionItemDto update(Long id, OptionItemRequest req) {
        OptionItem item = find(id);
        ListInfo info = BY_KEY.get(item.getListKey());

        String label = req.label.trim();
        item.setLabel(label);

        if (!info.keyed()) {
            String value = isBlank(req.value) ? label : req.value.trim();
            if (!value.equals(item.getValue())) rename(item, info, value);
        }

        if (req.enabled != null && req.enabled != item.isEnabled()) {
            if (!req.enabled && item.isLocked()) throw new IllegalArgumentException("\"" + item.getLabel() + "\" is used by the app and cannot be hidden");
            item.setEnabled(req.enabled);
        }
        return toDto(repo.save(item));
    }

    @Transactional
    public void delete(Long id) {
        OptionItem item = find(id);
        ListInfo info = BY_KEY.get(item.getListKey());

        if (!info.deletable()) throw new IllegalArgumentException("Choices of this list cannot be deleted, only renamed");
        if (info.key().equals("CLIENT_TYPE") && item.getValue().equalsIgnoreCase(Client.ClientType.INDIVIDUAL.getValue())) {
            throw new IllegalArgumentException("\"" + item.getLabel() + "\" is the default client type and cannot be deleted");
        }
        if (item.isLocked()) throw new IllegalArgumentException("\"" + item.getLabel() + "\" is used by the app and cannot be deleted");

        if (item.getListKey().equals("CASE_RELIEF")) {
            List<OptionItem> types = repo.findByListKeyAndParent("CASE_TYPE", item.getParent() + SEP + item.getValue());
            if (types.stream().anyMatch(OptionItem::isLocked)) {
                throw new IllegalArgumentException("\"" + item.getLabel() + "\" has a case type the app depends on, so it cannot be deleted");
            }
            repo.deleteAll(types);
        }
        repo.delete(item);
    }

    @Transactional
    public void move(Long id, boolean up) {
        OptionItem item = find(id);
        List<OptionItem> siblings = new ArrayList<>(
                repo.findByListKeyAndParentOrderBySortOrderAscIdAsc(item.getListKey(), item.getParent()));

        int i = -1;
        for (int k = 0; k < siblings.size(); k++) if (siblings.get(k).getId().equals(id)) i = k;
        int j = up ? i - 1 : i + 1;
        if (i < 0 || j < 0 || j >= siblings.size()) return;

        Collections.swap(siblings, i, j);
        for (int k = 0; k < siblings.size(); k++) siblings.get(k).setSortOrder(k);
        repo.saveAll(siblings);
    }

    @Transactional
    public void moveTo(Long id, int position) {
        OptionItem item = find(id);
        List<OptionItem> siblings = new ArrayList<>(
                repo.findByListKeyAndParentOrderBySortOrderAscIdAsc(item.getListKey(), item.getParent()));

        int i = -1;
        for (int k = 0; k < siblings.size(); k++) if (siblings.get(k).getId().equals(id)) i = k;
        if (i < 0) return;

        int j = Math.max(0, Math.min(position, siblings.size() - 1));
        if (i == j) return;

        siblings.add(j, siblings.remove(i));
        for (int k = 0; k < siblings.size(); k++) siblings.get(k).setSortOrder(k);
        repo.saveAll(siblings);
    }

    public boolean isOffered(String listKey, String value) {
        return value != null && repo.existsByListKeyAndValueIgnoreCaseAndEnabledTrue(listKey, value.trim());
    }

    public String canonical(String listKey, String value) {
        if (value == null || value.isBlank()) return null;

        String wanted = value.trim();
        return repo.findByListKey(listKey).stream()
                .map(OptionItem::getValue)
                .filter(v -> v.equalsIgnoreCase(wanted))
                .findFirst().orElse(null);
    }

    private void rename(OptionItem item, ListInfo info, String value) {
        if (item.isLocked()) throw new IllegalArgumentException("\"" + item.getValue() + "\" is used by the app and its name cannot be changed");
        if (repo.existsByListKeyAndParentAndValueIgnoreCase(info.key(), item.getParent(), value)
                && !value.equalsIgnoreCase(item.getValue())) {
            throw new IllegalArgumentException("\"" + value + "\" is already in this list");
        }

        if (item.getListKey().equals("CASE_RELIEF")) {
            String from = item.getParent() + SEP + item.getValue();
            String to = item.getParent() + SEP + value;
            List<OptionItem> types = repo.findByListKeyAndParent("CASE_TYPE", from);
            types.forEach(t -> t.setParent(to));
            repo.saveAll(types);
        }
        item.setValue(value);
    }

    private String parentFor(ListInfo info, String parent) {
        if (!info.cascade()) return "";
        if (isBlank(parent)) throw new IllegalArgumentException("Choose where this belongs");

        String p = parent.trim();
        if (info.key().equals("CASE_RELIEF") && !(p.equals("Civil") || p.equals("Criminal"))) {
            throw new IllegalArgumentException("Choose Civil or Criminal");
        }
        if (info.key().equals("CASE_TYPE")) {
            int cut = p.indexOf(SEP);
            if (cut < 0 || !repo.existsByListKeyAndParentAndValueIgnoreCase("CASE_RELIEF", p.substring(0, cut), p.substring(cut + SEP.length()))) {
                throw new IllegalArgumentException("Choose an existing relief");
            }
        }
        return p;
    }

    private OptionItem find(Long id) {
        return repo.findById(id).orElseThrow(() -> new IllegalArgumentException("Choice not found"));
    }

    private OptionItemDto toDto(OptionItem o) {
        return new OptionItemDto(o.getId(), o.getListKey(), o.getParent(), o.getValue(), o.getLabel(),
                o.getSortOrder(), o.isEnabled(), o.isLocked());
    }
}
