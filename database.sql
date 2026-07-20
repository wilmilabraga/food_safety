CREATE DATABASE IF NOT EXISTS food_safety
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE food_safety;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_results (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  total TINYINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_quiz_results_user_date (user_id, created_at),
  CONSTRAINT fk_quiz_results_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT chk_quiz_results_score CHECK (score <= total AND total > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_questions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_text TEXT NOT NULL,
  explanation TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quiz_options (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_id BIGINT UNSIGNED NOT NULL,
  option_text VARCHAR(255) NOT NULL,
  is_correct TINYINT(1) NOT NULL DEFAULT 0,
  position TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_quiz_options_question_id (question_id),
  UNIQUE KEY uq_quiz_options_question_position (question_id, position),
  CONSTRAINT fk_quiz_options_question
    FOREIGN KEY (question_id) REFERENCES quiz_questions(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB;

INSERT INTO quiz_questions (id, question_text, explanation) VALUES
  (1, 'Qual é o sistema mais usado para controlo preventivo de perigos alimentares?', 'O HACCP é a metodologia usada para analisar perigos e definir pontos críticos de controlo.'),
  (2, 'Qual prática evita a contaminação cruzada na cozinha?', 'Separar alimentos crus e preparados reduz o risco de transferência de microrganismos.'),
  (3, 'Para que servem os registos de rastreabilidade?', 'A rastreabilidade permite identificar a origem e o percurso dos produtos alimentares.'),
  (4, 'Por que o controlo de temperatura é importante?', 'Temperaturas adequadas limitam o crescimento de microrganismos e mantêm a segurança dos alimentos.'),
  (5, 'Quando deve ser trocada uma tábua de corte usada para carne crua?', 'Lavar e desinfetar frequentemente as tábuas após a manipulação de carne crua evita contaminação cruzada.'),
  (6, 'Qual é a temperatura segura para armazenamento de alimentos frios?', 'Manter alimentos frios abaixo de 5°C reduz o crescimento bacteriano e preserva a segurança.'),
  (7, 'Qual ação melhora a higiene das mãos antes de cozinhar?', 'Lavar as mãos com água e sabão durante pelo menos 20 segundos remove sujidade e germes.'),
  (8, 'O que é um perigo biológico na segurança alimentar?', 'Um perigo biológico inclui microrganismos como bactérias, vírus e parasitas que contaminar os alimentos.'),
  (9, 'Qual destes ingredientes exige mais atenção à origem e conservação?', 'Carnes e produtos frescos exigem controlo rigoroso de origem, armazenamento e cadeia fria.'),
  (10, 'Por que a documentação é essencial num sistema HACCP?', 'A documentação prova que os procedimentos foram seguidos e permite identificar e corrigir falhas.');

INSERT INTO quiz_options (question_id, option_text, is_correct, position) VALUES
  (1, 'HACCP', 1, 1),
  (1, 'ISO 9001', 0, 2),
  (1, 'CRM', 0, 3),
  (1, 'SEO', 0, 4),
  (2, 'Usar sempre a mesma tábua', 0, 1),
  (2, 'Separar alimentos crus e confecionados', 1, 2),
  (2, 'Deixar alimentos à temperatura ambiente', 0, 3),
  (2, 'Ignorar a higienização das mãos', 0, 4),
  (3, 'Apenas para marketing', 0, 1),
  (3, 'Para substituir a inspeção', 0, 2),
  (3, 'Para acompanhar produtos e ocorrências', 1, 3),
  (3, 'Para reduzir embalagens', 0, 4),
  (4, 'Melhora apenas o sabor', 0, 1),
  (4, 'Ajuda a limitar riscos microbiológicos', 1, 2),
  (4, 'Dispensa a limpeza', 0, 3),
  (4, 'Evita a necessidade de formação', 0, 4),
  (5, 'Nunca é necessário trocar', 0, 1),
  (5, 'Depois de cada uso com carne crua', 1, 2),
  (5, 'Só no final do dia', 0, 3),
  (5, 'Apenas quando mudar de tipo de carne', 0, 4),
  (6, 'Acima de 15°C', 0, 1),
  (6, 'Entre 8°C e 12°C', 0, 2),
  (6, 'Abaixo de 5°C', 1, 3),
  (6, 'A temperatura não importa', 0, 4),
  (7, 'Secar as mãos com um pano sujo', 0, 1),
  (7, 'Lavar com água e sabão por 20 segundos', 1, 2),
  (7, 'Usar apenas água fria', 0, 3),
  (7, 'Passar as mãos no avental', 0, 4),
  (8, 'Produtos químicos de limpeza', 0, 1),
  (8, 'Bactérias, vírus e parasitas', 1, 2),
  (8, 'Embalagens plásticas', 0, 3),
  (8, 'Temperatura de refrigeração', 0, 4),
  (9, 'Doces embalados', 0, 1),
  (9, 'Carnes e produtos frescos', 1, 2),
  (9, 'Utensílios limpos', 0, 3),
  (9, 'Bebidas engarrafadas', 0, 4),
  (10, 'Aumentar a produção', 0, 1),
  (10, 'Provar novos ingredientes', 0, 2),
  (10, 'Comprovar que os procedimentos são seguidos', 1, 3),
  (10, 'Reduzir o controlo de qualidade', 0, 4);
