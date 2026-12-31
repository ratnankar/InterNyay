package com.internyay.service;

import com.internyay.dto.JudgeProfileDto;
import com.internyay.dto.JudgeProfileRequest;
import com.internyay.dto.JudgeSeatDto;
import com.internyay.entity.DutyMagistrate;
import com.internyay.entity.Judge;
import com.internyay.entity.JudgeProfile;
import com.internyay.repository.DutyMagistrateRepository;
import com.internyay.repository.JudgeCourtNoRecordRepository;
import com.internyay.repository.JudgeProfileRepository;
import com.internyay.repository.JudgeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class JudgeProfileService {

    private static final int MAX_PHOTO_LENGTH = 2_000_000;

    private final JudgeProfileRepository profileRepo;
    private final JudgeRepository judgeRepo;
    private final JudgeCourtNoRecordRepository courtNoRepo;
    private final DutyMagistrateRepository dutyMagistrateRepo;

    public List<JudgeProfileDto> list() {
        Map<Long, List<String>> courts = judgeRepo.findAllSeats().stream()
                .collect(Collectors.groupingBy(JudgeSeatDto::profileId,
                        Collectors.mapping(s -> JudgeService.seatLabel(s.court(), s.district(), s.building(), s.floor(), s.courtRoomNo()),
                                Collectors.toList())));

        Map<Long, List<String>> courtNames = judgeRepo.findAllSeats().stream()
                .filter(s -> s.court() != null && !s.court().isBlank())
                .collect(Collectors.groupingBy(JudgeSeatDto::profileId,
                        Collectors.mapping(JudgeSeatDto::court, Collectors.collectingAndThen(Collectors.toCollection(java.util.LinkedHashSet::new), java.util.ArrayList::new))));

        Map<Long, List<JudgeSeatDto>> seats = judgeRepo.findAllSeats().stream()
                .collect(Collectors.groupingBy(JudgeSeatDto::profileId));

        return profileRepo.findByActiveTrueAndVacantFalseOrderByNameAsc().stream()
                .map(p -> JudgeProfileDto.from(p, courts.getOrDefault(p.getId(), List.of()), courtNames.getOrDefault(p.getId(), List.of()),
                        seats.getOrDefault(p.getId(), List.of())))
                .toList();
    }

    public JudgeProfile get(Long id) {
        return profileRepo.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Judge not found"));
    }

    public JudgeProfile requireActive(Long id) {
        JudgeProfile p = get(id);
        if (!p.isActive() || p.isVacant()) throw new NoSuchElementException("Judge not found");
        return p;
    }

    public JudgeProfile vacantProfile() {
        return profileRepo.findFirstByVacantTrue()
                .orElseThrow(() -> new IllegalStateException("The Vacant profile is missing, run the V12 migration"));
    }

    public JudgeProfileDto toDto(JudgeProfile p) {
        List<Judge> held = judgeRepo.findByProfileIdAndActiveTrue(p.getId());
        List<String> courts = held.stream()
                .map(j -> JudgeService.seatLabel(j.getCourt(), j.getDistrict(), j.getBuilding(), j.getFloor(), j.getCourtRoomNo()))
                .toList();
        List<String> courtNames = held.stream()
                .map(j -> j.getCourt()).filter(c -> c != null && !c.isBlank()).distinct().toList();
        List<JudgeSeatDto> seats = held.stream()
                .map(j -> new JudgeSeatDto(j.getId(), p.getId(), p.getName(), j.getCourt(), j.getDistrict(), j.getBuilding(), j.getFloor(), j.getCourtRoomNo()))
                .toList();
        return JudgeProfileDto.from(p, courts, courtNames, seats);
    }

    @Transactional
    public JudgeProfile create(JudgeProfileRequest req) {
        return createOrRestore(req.getName(), req.getPhoto());
    }

    @Transactional
    public JudgeProfile createOrRestore(String name, String photo) {
        String clean = cleanName(name);
        if (JudgeProfile.keyOf(clean).equals("vacant")) {
            throw new IllegalArgumentException("\"Vacant\" is reserved for a court without a judge. Use the Court vacant option in Change judge");
        }
        List<JudgeProfile> same = profileRepo.findByNameKey(JudgeProfile.keyOf(clean));

        if (same.stream().anyMatch(JudgeProfile::isActive)) {
            throw new IllegalArgumentException("\"" + clean + "\" is already in the Judges list. Choose that judge instead of adding again");
        }

        JudgeProfile profile = same.isEmpty() ? new JudgeProfile() : same.get(0);
        profile.setName(clean);
        profile.setActive(true);
        String cleaned = cleanPhoto(photo);
        if (cleaned != null || same.isEmpty()) profile.setPhoto(cleaned);
        return profileRepo.save(profile);
    }

    @Transactional
    public JudgeProfile update(Long id, JudgeProfileRequest req) {
        JudgeProfile profile = requireActive(id);

        String clean = cleanName(req.getName());
        boolean taken = profileRepo.findByNameKey(JudgeProfile.keyOf(clean)).stream()
                .anyMatch(p -> p.isActive() && !p.getId().equals(id));
        if (taken) {
            throw new IllegalArgumentException("\"" + clean + "\" is already in the Judges list");
        }

        String oldName = profile.getName();
        profile.setName(clean);
        if (req.getPhoto() != null) profile.setPhoto(cleanPhoto(req.getPhoto()));
        JudgeProfile saved = profileRepo.save(profile);

        for (Judge listing : judgeRepo.findByProfileIdAndActiveTrue(id)) {
            LocalDate today = LocalDate.now();
            List<DutyMagistrate> linked = dutyMagistrateRepo.findByJudgeId(listing.getId()).stream()
                    .filter(d -> d.getJudgeName() == null || d.getJudgeName().equalsIgnoreCase(oldName))
                    .filter(d -> d.getTillDate() == null || Boolean.TRUE.equals(d.getFurtherOrder()) || !d.getTillDate().isBefore(today))
                    .toList();
            linked.forEach(d -> d.applyJudge(listing));
            dutyMagistrateRepo.saveAll(linked);
        }
        return saved;
    }

    @Transactional
    public void delete(Long id) {
        JudgeProfile profile = requireActive(id);

        if (!judgeRepo.findByProfileIdAndActiveTrue(id).isEmpty()) {
            throw new IllegalArgumentException(profile.getName()
                    + " still holds a court. Use Change judge on that court first, then remove this judge");
        }

        boolean hasHistory = judgeRepo.existsByProfileId(id) || courtNoRepo.existsByProfileId(id);
        if (hasHistory) {
            profile.setActive(false);
            profileRepo.save(profile);
        } else {
            profileRepo.delete(profile);
        }
    }

    private String cleanName(String name) {
        String clean = name == null ? "" : name.trim().replaceAll("\\s+", " ");
        if (clean.isEmpty()) throw new IllegalArgumentException("Judge name is required");
        return clean;
    }

    public String cleanPhoto(String photo) {
        if (photo == null || photo.isBlank()) return null;
        if (!photo.startsWith("data:image/") || photo.length() > MAX_PHOTO_LENGTH) {
            throw new IllegalArgumentException("Photo must be an image smaller than 2MB");
        }
        return photo;
    }
}
