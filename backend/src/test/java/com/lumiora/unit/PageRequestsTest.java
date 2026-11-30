package com.lumiora.unit;

import com.lumiora.common.constants.AppConstants;
import com.lumiora.common.web.PageRequests;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class PageRequestsTest {

    private static final Sort DEFAULT = Sort.by("name");

    @Test
    void clampsPageAndSize() {
        Pageable pageable = PageRequests.of(-3, 10_000, null, Set.of(), DEFAULT);
        assertThat(pageable.getPageNumber()).isZero();
        assertThat(pageable.getPageSize()).isEqualTo(AppConstants.MAX_PAGE_SIZE);

        assertThat(PageRequests.of(null, null, DEFAULT).getPageSize()).isEqualTo(AppConstants.DEFAULT_PAGE_SIZE);
    }

    @Test
    void onlyWhitelistedSortPropertiesAreUsed() {
        Pageable allowed = PageRequests.of(0, 10, "createdAt,desc", Set.of("createdAt"), DEFAULT);
        assertThat(allowed.getSort().getOrderFor("createdAt").getDirection()).isEqualTo(Sort.Direction.DESC);

        Pageable rejected = PageRequests.of(0, 10, "password,asc", Set.of("createdAt"), DEFAULT);
        assertThat(rejected.getSort()).isEqualTo(DEFAULT);
    }

    @Test
    void blankSearchBecomesNull() {
        assertThat(PageRequests.search("   ")).isNull();
        assertThat(PageRequests.search(" java ")).isEqualTo("java");
    }
}
