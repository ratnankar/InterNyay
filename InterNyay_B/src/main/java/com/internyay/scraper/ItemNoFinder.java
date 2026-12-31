package com.internyay.scraper;

import java.util.Optional;

public interface ItemNoFinder {

    Optional<Integer> findItemNo(String caseNo);
}
