package com.internyay.service;

import com.internyay.dto.CourtDto;
import com.internyay.dto.CourtMoveRequest;
import com.internyay.entity.Court;
import com.internyay.entity.DutyMagistrate;
import com.internyay.entity.Judge;
import com.internyay.entity.JudgeCourtNoRecord;
import com.internyay.repository.CourtRepository;
import com.internyay.repository.DutyMagistrateRepository;
import com.internyay.repository.JudgeCourtNoRecordRepository;
import com.internyay.repository.JudgeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Optional;

import static com.internyay.util.Texts.blankToNull;
import static com.internyay.util.Texts.trimToEmpty;

@Service
@RequiredArgsConstructor
public class CourtNoTransferService {

    private final CourtRepository courtRepo;
    private final CourtService courtService;
    private final JudgeRepository judgeRepo;
    private final JudgeCourtNoRecordRepository courtNoRepo;
    private final DutyMagistrateRepository dutyRepo;

    @Transactional
    public List<CourtDto> move(Long id, CourtMoveRequest req) {
        Court row = courtRepo.findById(id).orElseThrow(() -> new NoSuchElementException("Court entry not found"));
        if (row.getCourtNo().isEmpty()) throw new IllegalArgumentException("Only a court no. can be moved");

        List<Court> ofCourt = rowsOf(row.getCourt());
        boolean high = ofCourt.stream().anyMatch(Court::isHighCourt);
        String wantedDistrict = trimToEmpty(req == null ? null : req.district());
        String wantedBuilding = trimToEmpty(req == null ? null : req.building());
        String wantedFloor = trimToEmpty(req == null ? null : req.floor());

        if (high && !wantedDistrict.isEmpty()) {
            throw new IllegalArgumentException(row.getCourt() + " is a high court and has no districts");
        }
        String toDistrict = wantedDistrict.isEmpty() ? "" : ofCourt.stream().map(Court::getDistrict)
                .filter(d -> !d.isEmpty() && d.equalsIgnoreCase(wantedDistrict)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("District \"" + wantedDistrict + "\" is not in the "
                        + row.getCourt() + " court. A court no. can only move inside its own court"));

        String toBuilding = ofCourt.stream().filter(r -> r.getDistrict().equals(toDistrict)).map(Court::getBuilding)
                .filter(b -> !b.isEmpty() && b.equalsIgnoreCase(wantedBuilding)).findFirst().orElse(wantedBuilding);

        String toFloor = ofCourt.stream().filter(r -> r.getDistrict().equals(toDistrict) && r.getBuilding().equalsIgnoreCase(toBuilding))
                .map(Court::getFloor).filter(x -> !x.isEmpty() && x.equalsIgnoreCase(wantedFloor)).findFirst().orElse(wantedFloor);

        if (row.getDistrict().equals(toDistrict) && row.getBuilding().equalsIgnoreCase(toBuilding) && row.getFloor().equalsIgnoreCase(toFloor)) {
            throw new IllegalArgumentException("Court no. " + row.getCourtNo() + " is already in " + placeText(row.getCourt(), toDistrict, toBuilding, toFloor));
        }
        boolean taken = ofCourt.stream().anyMatch(r -> !r.getId().equals(row.getId()) && r.getDistrict().equals(toDistrict)
                && r.getBuilding().equalsIgnoreCase(toBuilding) && r.getFloor().equalsIgnoreCase(toFloor)
                && r.getCourtNo().equalsIgnoreCase(row.getCourtNo()));
        if (taken) {
            throw new IllegalArgumentException("Court no. " + row.getCourtNo() + " is already listed in "
                    + placeText(row.getCourt(), toDistrict, toBuilding, toFloor) + ". Remove or move that one first");
        }

        ensureBuilding(row.getCourt(), toDistrict, toBuilding, ofCourt, high);
        ensureFloor(row.getCourt(), toDistrict, toBuilding, toFloor, rowsOf(row.getCourt()), high);
        relocate(row, toDistrict, toBuilding, toFloor, req != null && req.correction());
        return courtService.list();
    }

    @Transactional
    public Court resolveForListing(String court, String district, String building, String floor, String courtNo) {
        String d = trimToEmpty(district), b = trimToEmpty(building), f = trimToEmpty(floor), n = trimToEmpty(courtNo);
        Court base = courtService.listingBaseOf(court, d);
        if (b.isEmpty() && f.isEmpty() && n.isEmpty()) return base;

        List<Court> rows = rowsOf(base.getCourt());
        String where = d.isEmpty() ? base.getCourt() + " without a district" : d + " / " + base.getCourt();

        if (n.isEmpty() && f.isEmpty()) {
            boolean inDistrict = rows.stream().anyMatch(r -> r.getDistrict().equals(d) && r.getBuilding().equalsIgnoreCase(b));
            boolean noDistrict = !d.isEmpty() && rows.stream().anyMatch(r -> r.getDistrict().isEmpty() && r.getBuilding().equalsIgnoreCase(b));
            if (inDistrict || noDistrict) return ensureBuilding(base.getCourt(), d, b, rows, false);
            throw new IllegalArgumentException("Building \"" + b + "\" is not listed for " + where
                    + " in the court table. Add it under Admin > Courts first");
        }
        if (n.isEmpty()) {
            boolean inDistrict = rows.stream().anyMatch(r -> r.getDistrict().equals(d) && r.getBuilding().equalsIgnoreCase(b) && r.getFloor().equalsIgnoreCase(f));
            boolean noDistrict = !d.isEmpty() && rows.stream().anyMatch(r -> r.getDistrict().isEmpty() && r.getBuilding().equalsIgnoreCase(b) && r.getFloor().equalsIgnoreCase(f));
            if (inDistrict || noDistrict) {
                ensureBuilding(base.getCourt(), d, b, rows, false);
                return ensureFloor(base.getCourt(), d, b, f, rowsOf(base.getCourt()), false);
            }
            throw new IllegalArgumentException("Floor \"" + f + "\" is not listed for " + where
                    + (b.isEmpty() ? "" : ", building " + b) + " in the court table. Add it under Admin > Courts first");
        }

        Optional<Court> exact = rows.stream()
                .filter(r -> r.getDistrict().equals(d) && r.getBuilding().equalsIgnoreCase(b) && r.getFloor().equalsIgnoreCase(f)
                        && r.getCourtNo().equalsIgnoreCase(n))
                .findFirst();
        if (exact.isPresent()) return exact.get();

        if (!d.isEmpty()) {
            Optional<Court> unassigned = rows.stream()
                    .filter(r -> r.getDistrict().isEmpty() && r.getBuilding().equalsIgnoreCase(b) && r.getFloor().equalsIgnoreCase(f)
                            && r.getCourtNo().equalsIgnoreCase(n))
                    .findFirst();
            if (unassigned.isPresent()) {
                Court u = unassigned.get();
                String oldBuilding = u.getBuilding(), oldFloor = u.getFloor();
                ensureBuilding(base.getCourt(), d, oldBuilding, rows, false);
                String toBuilding = spellingIn(rows, d, oldBuilding);
                ensureFloor(base.getCourt(), d, toBuilding, oldFloor, rowsOf(base.getCourt()), false);
                relocate(u, d, toBuilding, floorSpellingIn(rowsOf(base.getCourt()), d, toBuilding, oldFloor), false);
                dropEmptyUnassigned(base.getCourt(), oldBuilding, oldFloor);
                return u;
            }
        }

        throw new IllegalArgumentException("Court no. \"" + n + "\" is not listed for " + where
                + (b.isEmpty() ? "" : ", building " + b) + (f.isEmpty() ? "" : ", floor " + f) + " in the court table. "
                + (d.isEmpty() ? "Choose its district, or add it under Admin > Courts first"
                               : "Add it under Admin > Courts first"));
    }

    private void relocate(Court row, String toDistrict, String toBuilding, String toFloor, boolean correction) {
        String oldDistrict = row.getDistrict(), oldBuilding = row.getBuilding(), oldFloor = row.getFloor();

        List<Judge> seats = judgeRepo.findByCourtAndDistrictAndCourtRoomNoIgnoreCaseAndActiveTrue(
                        row.getCourt(), oldDistrict, row.getCourtNo()).stream()
                .filter(j -> Objects.equals(lower(blankToNull(j.getBuilding())), lower(blankToNull(oldBuilding))))
                .filter(j -> Objects.equals(lower(blankToNull(j.getFloor())), lower(blankToNull(oldFloor))))
                .toList();

        row.setDistrict(toDistrict);
        row.setBuilding(toBuilding);
        row.setFloor(toFloor);
        courtRepo.saveAndFlush(row);

        if (seats.isEmpty()) return;
        Court base = courtService.listingBaseOf(row.getCourt(), toDistrict);
        LocalDate today = LocalDate.now();
        for (Judge judge : seats) {
            judge.setDistrict(toDistrict);
            judge.setBuilding(blankToNull(toBuilding));
            judge.setFloor(blankToNull(toFloor));
            judge.setCourtId(base.getId());
            judge.setUpdatedAt(LocalDateTime.now());
            judgeRepo.save(judge);
            movePeriod(judge, row, oldDistrict, correction, today);
            refreshRoster(judge, today);
        }
    }

    private void movePeriod(Judge judge, Court row, String oldDistrict, boolean correction, LocalDate today) {
        Optional<JudgeCourtNoRecord> open = courtNoRepo.findFirstByJudgeIdAndTillDateIsNullOrderByFromDateDesc(judge.getId());
        if (open.isEmpty()) return;

        JudgeCourtNoRecord current = open.get();
        boolean inPlace = correction || oldDistrict.isEmpty() || !current.getFromDate().isBefore(today);
        if (inPlace) {
            current.setCourt(row.getCourt());
            current.setDistrict(blankToNull(row.getDistrict()));
            current.setBuilding(blankToNull(row.getBuilding()));
            current.setFloor(blankToNull(row.getFloor()));
            courtNoRepo.save(current);
            return;
        }
        current.setTillDate(today.minusDays(1));
        courtNoRepo.save(current);
        courtNoRepo.save(JudgeCourtNoRecord.builder()
                .judgeId(judge.getId())
                .courtRoomNo(current.getCourtRoomNo())
                .fromDate(today)
                .building(blankToNull(row.getBuilding()))
                .floor(blankToNull(row.getFloor()))
                .court(row.getCourt())
                .district(blankToNull(row.getDistrict()))
                .judgeName(judge.getName())
                .profileId(judge.getProfile().getId())
                .build());
    }

    private void refreshRoster(Judge judge, LocalDate from) {
        List<DutyMagistrate> linked = dutyRepo.findByJudgeId(judge.getId()).stream()
                .filter(d -> d.getTillDate() == null || Boolean.TRUE.equals(d.getFurtherOrder()) || !d.getTillDate().isBefore(from))
                .filter(d -> d.getJudgeName() == null || d.getJudgeName().equalsIgnoreCase(judge.getName()))
                .toList();
        linked.forEach(d -> d.applyJudge(judge));
        dutyRepo.saveAll(linked);
    }

    private Court ensureBuilding(String court, String district, String building, List<Court> ofCourt, boolean high) {
        if (building.isEmpty()) return null;
        String spelled = spellingIn(ofCourt, district, building);
        return rowsOf(court).stream()
                .filter(r -> r.getDistrict().equals(district) && r.getBuilding().equalsIgnoreCase(spelled) && r.getCourtNo().isEmpty())
                .findFirst()
                .orElseGet(() -> courtRepo.save(Court.builder().court(court).district(district).building(spelled)
                        .floor("").courtNo("").highCourt(high).state(stateOf(ofCourt)).build()));
    }

    private Court ensureFloor(String court, String district, String building, String floor, List<Court> ofCourt, boolean high) {
        if (floor.isEmpty()) return null;
        String spelled = floorSpellingIn(ofCourt, district, building, floor);
        return rowsOf(court).stream()
                .filter(r -> r.getDistrict().equals(district) && r.getBuilding().equalsIgnoreCase(building)
                        && r.getFloor().equalsIgnoreCase(spelled) && r.getCourtNo().isEmpty())
                .findFirst()
                .orElseGet(() -> courtRepo.save(Court.builder().court(court).district(district).building(building)
                        .floor(spelled).courtNo("").highCourt(high).state(stateOf(ofCourt)).build()));
    }

    private static String stateOf(List<Court> ofCourt) {
        return ofCourt.isEmpty() ? "" : ofCourt.get(0).getState();
    }

    private static String floorSpellingIn(List<Court> ofCourt, String district, String building, String floor) {
        return ofCourt.stream().filter(r -> r.getDistrict().equals(district) && r.getBuilding().equalsIgnoreCase(building))
                .map(Court::getFloor).filter(x -> !x.isEmpty() && x.equalsIgnoreCase(floor)).findFirst().orElse(floor);
    }

    private void dropEmptyUnassigned(String court, String building, String floor) {
        if (!floor.isEmpty()) {
            List<Court> floorRows = rowsOf(court).stream()
                    .filter(r -> r.getDistrict().isEmpty() && r.getBuilding().equalsIgnoreCase(building) && r.getFloor().equalsIgnoreCase(floor)).toList();
            if (floorRows.stream().noneMatch(r -> !r.getCourtNo().isEmpty())) courtRepo.deleteAll(floorRows);
        }
        if (building.isEmpty()) return;
        List<Court> rows = rowsOf(court).stream()
                .filter(r -> r.getDistrict().isEmpty() && r.getBuilding().equalsIgnoreCase(building)).toList();
        boolean stillUsed = rows.stream().anyMatch(r -> !r.getCourtNo().isEmpty());
        if (!stillUsed) courtRepo.deleteAll(rows);
    }

    private static String spellingIn(List<Court> ofCourt, String district, String building) {
        return ofCourt.stream().filter(r -> r.getDistrict().equals(district)).map(Court::getBuilding)
                .filter(x -> !x.isEmpty() && x.equalsIgnoreCase(building)).findFirst().orElse(building);
    }

    private List<Court> rowsOf(String court) {
        return courtRepo.findAllByOrderByIdAsc().stream().filter(r -> r.getCourt().equals(court)).toList();
    }

    private static String placeText(String court, String district, String building, String floor) {
        StringBuilder sb = new StringBuilder(district.isEmpty() ? court + " (no district)" : district + " / " + court);
        sb.append(building.isEmpty() ? ", no building" : ", building " + building);
        if (!floor.isEmpty()) sb.append(", floor ").append(floor);
        return sb.toString();
    }

    private static String lower(String s) { return s == null ? null : s.toLowerCase(); }
}
