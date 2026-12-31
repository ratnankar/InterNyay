package com.internyay.service;

import com.internyay.entity.Case;
import com.internyay.entity.Court;
import com.internyay.repository.CourtRepository;
import com.internyay.util.CaseCatalog;
import com.internyay.util.CourtMatch;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class OrdersPolicyService {

    private final CourtRepository courtRepo;
    private final CourtService courtService;

    public record Verdict(boolean declared, String reason) {
        static Verdict yes() { return new Verdict(true, null); }
        static Verdict no(String reason) { return new Verdict(false, reason); }
    }

    public Verdict forCase(Case c) {

        if (CaseCatalog.isFamilyDispute(c.getReliefSought())) {
            return Verdict.no("Orders are not declared in family dispute cases");
        }

        if (courtService.isJuvenileJusticeBoard(c)) {
            return Verdict.no("Orders are not fetched for a Juvenile Justice Board");
        }

        Court place = c.getCourtPlace();

        if (place == null || CourtMatch.courtNo(c.getCourtNo()) == null) return Verdict.yes();

        Optional<Court> room = courtRepo
                .findByCourtAndDistrictAndMahilaCourtTrue(place.getCourt(), place.getDistrict()).stream()
                .filter(r -> CourtMatch.sameCourtNo(c.getCourtNo(), r.getCourtNo()))
                .findFirst();

        if (room.isPresent()) {
            return Verdict.no("Orders are not declared in a Mahila court");
        }

        return Verdict.yes();
    }
}
