package com.internyay.service;

import com.internyay.dto.CourtDto;
import com.internyay.dto.CourtRequest;
import com.internyay.entity.Court;
import com.internyay.repository.CaseRepository;
import com.internyay.repository.CourtRepository;
import com.internyay.util.CourtStates;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static com.internyay.util.Texts.trimToEmpty;

@Service
@RequiredArgsConstructor
public class CourtService {

    private final CourtRepository repo;
    private final CaseRepository caseRepo;
    private final EntityManager em;

    public List<CourtDto> list() {
        return repo.findAllByOrderByIdAsc().stream().map(CourtDto::from).toList();
    }

    public List<String> districtsOf(String court) {
        if (court == null) return List.of();
        String wanted = court.trim();
        return new LinkedHashSet<>(repo.findAllByOrderByIdAsc().stream()
                .filter(c -> c.getCourt().equalsIgnoreCase(wanted) && !c.getDistrict().isEmpty())
                .map(Court::getDistrict).toList()).stream().toList();
    }

    public Optional<String> courtOf(String district) {
        if (district == null || district.isBlank()) return Optional.empty();
        String wanted = district.trim();
        return repo.findAllByOrderByIdAsc().stream()
                .filter(c -> c.getDistrict().equalsIgnoreCase(wanted))
                .map(Court::getCourt).findFirst();
    }

    public String courtFor(String preferred, String district) {
        String wanted = trimToEmpty(preferred);
        List<Court> all = repo.findAllByOrderByIdAsc();
        return all.stream()
                .filter(c -> c.getDistrict().equalsIgnoreCase(district) && c.getCourt().equalsIgnoreCase(wanted))
                .map(Court::getCourt).findFirst()
                .or(() -> courtOf(district))
                .orElse(wanted);
    }

    public Optional<String> highCourt(String court) {
        if (court == null || court.isBlank()) return Optional.empty();
        String wanted = court.trim();
        return repo.findAllByOrderByIdAsc().stream()
                .filter(c -> c.isHighCourt() && c.getCourt().equalsIgnoreCase(wanted))
                .map(Court::getCourt).findFirst();
    }

    public String requireCourt(String court) {
        if (court == null || court.isBlank()) throw new IllegalArgumentException("Court is required");
        String wanted = court.trim();
        return repo.findAllByOrderByIdAsc().stream()
                .map(Court::getCourt).filter(c -> c.equalsIgnoreCase(wanted)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown court \"" + wanted + "\""));
    }

    public String requireDistrict(String district) {
        if (district == null || district.isBlank()) throw new IllegalArgumentException("District is required");
        String wanted = district.trim();
        return repo.findAllByOrderByIdAsc().stream()
                .map(Court::getDistrict).filter(d -> !d.isEmpty() && d.equalsIgnoreCase(wanted)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown district \"" + wanted + "\""));
    }

    public String requireDistrictOf(String court, String district) {
        String canonical = requireDistrict(district);
        if (!districtsOf(court).contains(canonical)) {
            throw new IllegalArgumentException("District \"" + canonical + "\" does not belong to the " + court + " court");
        }
        return canonical;
    }

    public Court placeOf(String court, String district) {
        if (court == null || court.isBlank()) throw new IllegalArgumentException("Court is required");
        String wantedCourt = court.trim();

        List<Court> all = repo.findAllByOrderByIdAsc();
        List<Court> ofCourt = all.stream().filter(r -> r.getCourt().equalsIgnoreCase(wantedCourt)).toList();
        if (ofCourt.isEmpty()) throw new IllegalArgumentException("Unknown court \"" + wantedCourt + "\"");

        if (ofCourt.stream().anyMatch(Court::isHighCourt)) {
            return ofCourt.stream()
                    .filter(r -> r.getDistrict().isEmpty() && r.getBuilding().isEmpty() && r.getFloor().isEmpty() && r.getCourtNo().isEmpty())
                    .findFirst().orElse(ofCourt.get(0));
        }

        if (district == null || district.isBlank()) throw new IllegalArgumentException("District is required");
        String wantedDistrict = district.trim();

        List<Court> ofDistrict = ofCourt.stream()
                .filter(r -> !r.getDistrict().isEmpty() && r.getDistrict().equalsIgnoreCase(wantedDistrict)).toList();
        if (ofDistrict.isEmpty()) {
            boolean known = all.stream().anyMatch(r -> !r.getDistrict().isEmpty() && r.getDistrict().equalsIgnoreCase(wantedDistrict));
            throw new IllegalArgumentException(known
                    ? "District \"" + wantedDistrict + "\" does not belong to the " + ofCourt.get(0).getCourt() + " court"
                    : "Unknown district \"" + wantedDistrict + "\"");
        }

        return ofDistrict.stream()
                .filter(r -> r.getBuilding().isEmpty() && r.getFloor().isEmpty() && r.getCourtNo().isEmpty())
                .findFirst().orElse(ofDistrict.get(0));
    }

    public Court listingBaseOf(String court, String district) {
        String d = trimToEmpty(district);
        if (!d.isEmpty()) return placeOf(court, d);
        if (trimToEmpty(court).isEmpty()) throw new IllegalArgumentException("Court is required");

        List<Court> ofCourt = repo.findAllByOrderByIdAsc().stream()
                .filter(r -> r.getCourt().equalsIgnoreCase(trimToEmpty(court))).toList();
        if (ofCourt.isEmpty()) throw new IllegalArgumentException("Unknown court \"" + trimToEmpty(court) + "\"");
        if (ofCourt.stream().anyMatch(Court::isHighCourt)) return placeOf(court, "");

        return ofCourt.stream()
                .filter(r -> r.getDistrict().isEmpty() && r.getBuilding().isEmpty() && r.getFloor().isEmpty() && r.getCourtNo().isEmpty())
                .findFirst()
                .orElseGet(() -> repo.save(Court.builder().court(ofCourt.get(0).getCourt())
                        .district("").building("").floor("").courtNo("").highCourt(false)
                        .state(ofCourt.get(0).getState()).build()));
    }

    public String requireCourtNo(Court place, String courtNo) {
        String n = trimToEmpty(courtNo);
        if (n.isEmpty()) return null;
        return repo.findAllByOrderByIdAsc().stream()
                .filter(r -> r.getCourt().equals(place.getCourt()) && r.getDistrict().equals(place.getDistrict())
                        && !r.getCourtNo().isEmpty() && r.getCourtNo().equalsIgnoreCase(n))
                .map(Court::getCourtNo).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Court no. \"" + n + "\" is not listed for "
                        + (place.getDistrict().isEmpty() ? place.getCourt() : place.getDistrict() + " / " + place.getCourt())
                        + " in the court table"));
    }

    public Court requireRoom(Court place, String courtNo, String building, String floor) {
        String n = trimToEmpty(courtNo), b = trimToEmpty(building), f = trimToEmpty(floor);
        if (n.isEmpty()) return null;
        List<Court> hits = repo.findAllByOrderByIdAsc().stream()
                .filter(r -> r.getCourt().equals(place.getCourt()) && r.getDistrict().equals(place.getDistrict())
                        && !r.getCourtNo().isEmpty() && r.getCourtNo().equalsIgnoreCase(n)
                        && (b.isEmpty() || r.getBuilding().equalsIgnoreCase(b))
                        && (f.isEmpty() || r.getFloor().equalsIgnoreCase(f)))
                .toList();
        if (hits.isEmpty()) {
            requireCourtNo(place, courtNo);
            throw new IllegalArgumentException("Court no. \"" + n + "\" is not listed in building \"" + b + "\""
                    + (f.isEmpty() ? "" : ", floor " + f) + " in the court table");
        }
        if (b.isEmpty() && hits.stream().map(r -> r.getBuilding() + "|" + r.getFloor()).distinct().count() > 1) {
            throw new IllegalArgumentException("Court no. \"" + n + "\" is in more than one building. Choose the building");
        }
        return hits.get(0);
    }

    public Court requirePlace(String court, String district, String building, String floor, String courtNo) {
        Court base = listingBaseOf(court, district);
        String b = trimToEmpty(building), f = trimToEmpty(floor), n = trimToEmpty(courtNo);
        if (b.isEmpty() && f.isEmpty() && n.isEmpty()) return base;

        List<Court> rows = repo.findAllByOrderByIdAsc().stream()
                .filter(r -> r.getCourt().equals(base.getCourt()) && r.getDistrict().equals(base.getDistrict()))
                .toList();
        String where = base.getDistrict().isEmpty() ? base.getCourt() : base.getDistrict() + " / " + base.getCourt();

        if (!b.isEmpty() && rows.stream().noneMatch(r -> r.getBuilding().equalsIgnoreCase(b))) {
            throw new IllegalArgumentException("Building \"" + b + "\" is not listed for " + where
                    + " in the court table. Add it under Admin > Courts first");
        }
        if (!f.isEmpty() && rows.stream().noneMatch(r -> r.getBuilding().equalsIgnoreCase(b) && r.getFloor().equalsIgnoreCase(f))) {
            throw new IllegalArgumentException("Floor \"" + f + "\" is not listed for " + where
                    + (b.isEmpty() ? "" : ", building " + b) + " in the court table. Add it under Admin > Courts first");
        }
        if (n.isEmpty()) {
            return rows.stream()
                    .filter(r -> r.getBuilding().equalsIgnoreCase(b) && r.getFloor().equalsIgnoreCase(f))
                    .min(java.util.Comparator.comparing((Court r) -> !r.getCourtNo().isEmpty()))
                    .orElse(base);
        }
        return rows.stream()
                .filter(r -> r.getBuilding().equalsIgnoreCase(b) && r.getFloor().equalsIgnoreCase(f) && r.getCourtNo().equalsIgnoreCase(n))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Court no. \"" + n + "\" is not listed for " + where
                        + (b.isEmpty() ? "" : ", building " + b) + (f.isEmpty() ? "" : ", floor " + f)
                        + " in the court table. Add it under Admin > Courts first"));
    }

    private void insert(String court, String district, String building, String floor, String courtNo, boolean highCourt, String state) {
        String c = trimToEmpty(court);
        if (c.isEmpty()) return;
        String d = trimToEmpty(district), b = trimToEmpty(building), f = trimToEmpty(floor), n = trimToEmpty(courtNo);
        if (!repo.existsByCourtAndDistrictAndBuildingAndFloorAndCourtNo(c, d, b, f, n)) {
            repo.save(Court.builder().court(c).district(d).building(b).floor(f).courtNo(n).highCourt(highCourt).state(state).build());
        }
    }

    @Transactional
    public List<CourtDto> setMahilaCourt(Long id, boolean mahilaCourt) {
        Court row = repo.findById(id).orElseThrow(() -> new NoSuchElementException("Court entry not found"));
        if (row.getCourtNo().isEmpty()) {
            throw new IllegalArgumentException("Only a court no. can be marked as a Mahila court");
        }
        row.setMahilaCourt(mahilaCourt);
        repo.save(row);
        return list();
    }

    @Transactional
    public List<CourtDto> setJuvenileJusticeBoard(String court, boolean juvenileJusticeBoard) {
        String wanted = trimToEmpty(court);
        List<Court> rows = repo.findAllByOrderByIdAsc().stream()
                .filter(r -> r.getCourt().equalsIgnoreCase(wanted)).toList();
        if (rows.isEmpty()) throw new NoSuchElementException("Court not found");
        if (rows.stream().anyMatch(Court::isHighCourt)) {
            throw new IllegalArgumentException(rows.get(0).getCourt() + " is a high court and cannot be a Juvenile Justice Board");
        }
        rows.forEach(r -> r.setJuvenileJusticeBoard(juvenileJusticeBoard));
        repo.saveAll(rows);
        return list();
    }

    public boolean isJuvenileJusticeBoard(Court place) {
        return place != null && repo.findByJuvenileJusticeBoardTrue().stream()
                .anyMatch(r -> r.getCourt().equalsIgnoreCase(place.getCourt()));
    }

    public boolean isJuvenileJusticeBoard(com.internyay.entity.Case c) {
        return isJuvenileJusticeBoard(c.getCourtPlace());
    }

    public java.util.function.Predicate<com.internyay.entity.Case> juvenileBoardCases() {
        java.util.Set<String> boards = repo.findByJuvenileJusticeBoardTrue().stream()
                .map(r -> r.getCourt().toLowerCase()).collect(java.util.stream.Collectors.toSet());
        return c -> c.getCourtPlace() != null && boards.contains(c.getCourtPlace().getCourt().toLowerCase());
    }

    @Transactional
    public List<CourtDto> add(CourtRequest req) {
        String court = trimToEmpty(req.getCourt()), district = trimToEmpty(req.getDistrict());
        String building = trimToEmpty(req.getBuilding()), floor = trimToEmpty(req.getFloor()), courtNo = trimToEmpty(req.getCourtNo());
        if (court.isEmpty()) throw new IllegalArgumentException("Court is required");

        List<Court> rows = repo.findAllByOrderByIdAsc().stream()
                .filter(r -> r.getCourt().equalsIgnoreCase(court)).toList();
        boolean exists = !rows.isEmpty();
        boolean isHigh = exists ? rows.stream().anyMatch(Court::isHighCourt) : req.isHighCourt();
        String stored = exists ? rows.get(0).getCourt() : court;
        String state = exists ? rows.get(0).getState() : CourtStates.canonical(req.getState());

        if (isHigh && !district.isEmpty()) {
            throw new IllegalArgumentException(stored + " is a high court and cannot have districts");
        }
        String storedDistrict = rows.stream().map(Court::getDistrict)
                .filter(d -> !d.isEmpty() && d.equalsIgnoreCase(district)).findFirst().orElse(district);

        String storedBuilding = rows.stream().filter(r -> r.getDistrict().equals(storedDistrict)).map(Court::getBuilding)
                .filter(b -> !b.isEmpty() && b.equalsIgnoreCase(building)).findFirst().orElse(building);
        String storedFloor = rows.stream().filter(r -> r.getDistrict().equals(storedDistrict) && r.getBuilding().equalsIgnoreCase(building))
                .map(Court::getFloor).filter(x -> !x.isEmpty() && x.equalsIgnoreCase(floor)).findFirst().orElse(floor);
        String where = storedDistrict.isEmpty() ? stored + " (no district)" : storedDistrict + " / " + stored;

        if (!building.isEmpty() && floor.isEmpty() && courtNo.isEmpty()
                && rows.stream().anyMatch(r -> r.getDistrict().equals(storedDistrict) && r.getBuilding().equalsIgnoreCase(building))) {
            throw new IllegalArgumentException("Building " + storedBuilding + " is already listed for " + where);
        }
        if (!floor.isEmpty() && courtNo.isEmpty() && rows.stream().anyMatch(r -> r.getDistrict().equals(storedDistrict)
                && r.getBuilding().equalsIgnoreCase(building) && r.getFloor().equalsIgnoreCase(floor))) {
            throw new IllegalArgumentException("Floor " + storedFloor + " is already listed for " + where
                    + (building.isEmpty() ? "" : ", building " + storedBuilding));
        }
        if (!courtNo.isEmpty() && rows.stream().anyMatch(r -> r.getDistrict().equals(storedDistrict)
                && r.getBuilding().equalsIgnoreCase(building) && r.getFloor().equalsIgnoreCase(floor)
                && r.getCourtNo().equalsIgnoreCase(courtNo))) {
            throw new IllegalArgumentException("Court no. " + courtNo + " is already listed for " + where
                    + (building.isEmpty() ? "" : ", building " + storedBuilding)
                    + (floor.isEmpty() ? "" : ", floor " + storedFloor));
        }

        if (!exists && district.isEmpty() && building.isEmpty() && floor.isEmpty() && courtNo.isEmpty()) {
            insert(stored, "", "", "", "", isHigh, state);
        } else {
            if (!exists) insert(stored, "", "", "", "", isHigh, state);
            if (!storedDistrict.isEmpty()) insert(stored, storedDistrict, "", "", "", false, state);
            if (!building.isEmpty()) insert(stored, storedDistrict, storedBuilding, "", "", isHigh, state);
            if (!floor.isEmpty()) insert(stored, storedDistrict, storedBuilding, storedFloor, "", isHigh, state);
            if (!courtNo.isEmpty()) insert(stored, storedDistrict, storedBuilding, storedFloor, courtNo, isHigh, state);
        }
        return list();
    }

    @Transactional
    public List<CourtDto> delete(Long id, String scope) {
        Court target = repo.findById(id).orElseThrow(() -> new NoSuchElementException("Court entry not found"));
        String mode = scope == null ? "row" : scope.trim().toLowerCase();
        if (mode.equals("district") && target.getDistrict().isEmpty()) {
            throw new IllegalArgumentException("This is not a district. Remove its buildings and court numbers one by one");
        }

        List<Court> rows = repo.findAllByOrderByIdAsc().stream().filter(r -> switch (mode) {
            case "court" -> r.getCourt().equals(target.getCourt());
            case "district" -> r.getCourt().equals(target.getCourt()) && r.getDistrict().equals(target.getDistrict());
            case "row" -> r.getId().equals(target.getId());
            default -> throw new IllegalArgumentException("Unknown scope \"" + scope + "\"");
        }).toList();

        String blocker = usedBy(target, mode, rows.stream().map(Court::getId).toList());
        if (blocker != null) {
            throw new IllegalArgumentException("Cannot remove it, it is still used by " + blocker + ". Move or delete those first.");
        }

        repo.deleteAll(rows);
        return list();
    }

    private String usedBy(Court t, String mode, List<Long> rowIds) {
        List<String> used = new java.util.ArrayList<>();

        long activeCases = caseRepo.countActiveAtCourts(rowIds);
        long deletedCases = caseRepo.countDeletedAtCourts(rowIds);
        if (activeCases > 0) used.add(activeCases + " cases");
        if (deletedCases > 0) used.add(deletedCases + " deleted cases");

        boolean roomOnly = mode.equals("row") && !t.getCourtNo().isEmpty();

        if (roomOnly) {
            count(used, "judges", "SELECT COUNT(*) FROM judges WHERE active = TRUE AND court = ?1 AND COALESCE(district, '') = ?2"
                            + " AND COALESCE(building, '') = ?3 AND COALESCE(floor, '') = ?4 AND court_room_no = ?5",
                    t.getCourt(), t.getDistrict(), t.getBuilding(), t.getFloor(), t.getCourtNo());
            return used.isEmpty() ? null : String.join(", ", used);
        }
        if (mode.equals("row") && t.getCourtNo().isEmpty() && (!t.getBuilding().isEmpty() || !t.getFloor().isEmpty())) {
            return used.isEmpty() ? null : String.join(", ", used);
        }

        boolean wholeCourt = mode.equals("court");
        String where = wholeCourt ? "court = ?1" : "court = ?1 AND district = ?2";
        Object[] args = wholeCourt ? new Object[]{t.getCourt()} : new Object[]{t.getCourt(), t.getDistrict()};

        count(used, "judges", "SELECT COUNT(*) FROM judges WHERE active = TRUE AND " + where, args);
        count(used, "bail roster entries", "SELECT COUNT(*) FROM bail_roster_records WHERE " + where, args);
        count(used, "duty magistrate entries", "SELECT COUNT(*) FROM duty_magistrate_roster WHERE " + where, args);
        count(used, "judges on leave entries", "SELECT COUNT(*) FROM judges_on_leave WHERE " + where, args);
        count(used, "district PDFs", "SELECT COUNT(*) FROM district_pdfs WHERE " + where, args);
        count(used, "police districts", "SELECT COUNT(*) FROM police_districts WHERE court = ?1", t.getCourt());
        return used.isEmpty() ? null : String.join(", ", used);
    }

    private void count(List<String> used, String label, String sql, Object... args) {
        var q = em.createNativeQuery(sql);
        for (int i = 0; i < args.length; i++) q.setParameter(i + 1, args[i]);
        long n = ((Number) q.getSingleResult()).longValue();
        if (n > 0) used.add(n + " " + label);
    }
}
