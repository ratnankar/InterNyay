package com.internyay.repository;

import com.internyay.entity.MediationHearing;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MediationHearingRepository extends JpaRepository<MediationHearing, Long> {

    List<MediationHearing> findByMediationIdInOrderByHearingDateDesc(Collection<Long> mediationIds);

    Optional<MediationHearing> findByMediationIdAndHearingDate(Long mediationId, LocalDate date);

    boolean existsByMediationIdAndHearingDate(Long mediationId, LocalDate date);
}
