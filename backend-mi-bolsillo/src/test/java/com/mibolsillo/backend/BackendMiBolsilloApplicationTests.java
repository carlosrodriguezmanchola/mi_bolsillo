package com.mibolsillo.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

// Usa el perfil test: base o esquema de pruebas (TEST_DB_NAME) en el PostgreSQL local.
@SpringBootTest
@ActiveProfiles("test")
class BackendMiBolsilloApplicationTests {

	@Test
	void contextLoads() {
	}

}
