package com.mibolsillo.backend.shared.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

class PageRequestsTest {

	@Test
	void newestFirst_ordersByDateAndThenById_bothDescending() {
		Pageable pageable = PageRequests.newestFirst(2, 15);

		assertThat(pageable.getPageNumber()).isEqualTo(2);
		assertThat(pageable.getPageSize()).isEqualTo(15);
		assertThat(pageable.getSort())
				.containsExactly(Sort.Order.desc("transactionDate"), Sort.Order.desc("id"));
	}

	@Test
	void largestPage_keepsTheOffsetWithinAnInt() {
		long offset = PageRequests.newestFirst(PageRequests.MAX_PAGE, PageRequests.MAX_SIZE).getOffset();

		assertThat(offset).isLessThanOrEqualTo(Integer.MAX_VALUE);
	}

}
