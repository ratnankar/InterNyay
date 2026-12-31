package com.internyay.repository;

import com.internyay.entity.DrtTribunal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DrtTribunalRepository extends JpaRepository<DrtTribunal, Long> {

    List<DrtTribunal> findAllByOrderBySortOrderAscIdAsc();

    boolean existsByKindAndIdNot(String kind, Long id);

    boolean existsByKind(String kind);
}
