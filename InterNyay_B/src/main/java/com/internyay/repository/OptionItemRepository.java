package com.internyay.repository;

import com.internyay.entity.OptionItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OptionItemRepository extends JpaRepository<OptionItem, Long> {

    List<OptionItem> findAllByOrderByListKeyAscParentAscSortOrderAscIdAsc();

    List<OptionItem> findByListKeyAndParentOrderBySortOrderAscIdAsc(String listKey, String parent);

    List<OptionItem> findByListKey(String listKey);

    List<OptionItem> findByListKeyAndParent(String listKey, String parent);

    boolean existsByListKeyAndParentAndValueIgnoreCase(String listKey, String parent, String value);

    boolean existsByListKeyAndValueIgnoreCaseAndEnabledTrue(String listKey, String value);
}
