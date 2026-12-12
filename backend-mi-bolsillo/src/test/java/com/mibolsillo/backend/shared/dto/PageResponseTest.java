package com.mibolsillo.backend.shared.dto;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

class PageResponseTest {

	@Test
	void from_mapsTheContentAndTheTotals() {
		PageResponse<String> page = PageResponse.from(new PageImpl<>(List.of(1, 2), PageRequest.of(1, 2), 5),
				number -> "n" + number);

		assertThat(page).isEqualTo(new PageResponse<>(List.of("n1", "n2"), 1, 2, 5, 3));
	}

	@Test
	void json_hasOnlyTheContractFields() {
		JsonMapper mapper = JsonMapper.builder().build();

		ObjectNode json = mapper.valueToTree(new PageResponse<>(List.of(), 0, 20, 0, 0));

		assertThat(json.propertyNames())
				.containsExactlyInAnyOrder("content", "page", "size", "totalElements", "totalPages");
	}

}
