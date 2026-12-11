package com.mibolsillo.backend.shared.service;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/** Paginación de los historiales de movimientos. El orden es fijo: no lo elige quien consulta. */
public final class PageRequests {

	public static final int DEFAULT_SIZE = 20;
	public static final int MAX_SIZE = 100;
	/** Mayor página cuyo desplazamiento, con el tamaño máximo, cabe en un {@code int}. */
	public static final int MAX_PAGE = 21474836;

	private PageRequests() {
	}

	/** Del más reciente al más antiguo; a igual fecha y hora, primero el último registrado. */
	public static Pageable newestFirst(int page, int size) {
		return PageRequest.of(page, size, Sort.by(Sort.Order.desc("transactionDate"), Sort.Order.desc("id")));
	}

}
