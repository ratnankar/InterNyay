package com.internyay.repository;

import com.internyay.entity.ConsumerCommission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ConsumerCommissionRepository extends JpaRepository<ConsumerCommission, Long> {

    List<ConsumerCommission> findAllByOrderBySortOrderAscIdAsc();

    boolean existsByKind(String kind);

    boolean existsByKindAndIdNot(String kind, Long id);
}
