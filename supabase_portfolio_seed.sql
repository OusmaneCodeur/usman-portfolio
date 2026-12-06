-- Donnees de depart extraites de src/data/profile.js, projects.js,
-- skills.js, education.js et des textes publics de Hero.js/About.js.
--
-- Limite importante : le schema Supabase distant n'a pas pu etre inspecte.
-- Ce seed cible le schema defini dans supabase_portfolio.sql et les champs
-- additifs de supabase_portfolio_sync_migration.sql. Appliquer et verifier ces
-- scripts manuellement avant ce seed. Il ne cree ni ne modifie aucune table.
-- Les valeurs de profil, projets, competences et parcours peuvent etre
-- reexecutees sans creer de doublons.
--
-- Aucun message, reponse, evenement analytics, certification ou ressource
-- n'est insere : ces donnees ne sont pas presentes dans le code actuel.
-- Les parametres ne sont pas modifies car le code public ne definit pas
-- de valeurs reelles pour le mode maintenance ou le statut professionnel.

BEGIN;

INSERT INTO public.portfolio_profile (
  id,
  full_name,
  professional_title,
  presentation,
  hero_intro,
  about_paragraphs,
  about_facts,
  languages,
  qualities,
  email,
  phone,
  location,
  avatar_path,
  cv_path,
  github_url,
  linkedin_url,
  is_published
)
VALUES (
  1,
  'Ousmane DIENG',
  'Développeur Web & Référent Digital',
  $presentation$Je transforme les idées en expériences digitales. Entre développement web, design et communication digitale, je conçois des solutions qui allient créativité, technique et impact.

Je suis Ousmane DIENG, Développeur Web et Référent Digital basé à Guédiawaye, Dakar.

Mon parcours associe le développement d'applications web et mobiles, le design graphique, la communication digitale et la gestion de projets numériques.

Mes différentes formations et mes projets personnels et académiques m'ont permis de développer une vision polyvalente du numérique.

J'aime comprendre les besoins, imaginer des solutions, concevoir des interfaces et participer à la réalisation de projets qui répondent à des problématiques concrètes.

Ma démarche repose sur la créativité, la rigueur, l'analyse et l'envie d'apprendre continuellement.$presentation$,
  'Je transforme les idées en expériences digitales. Entre développement web, design et communication digitale, je conçois des solutions qui allient créativité, technique et impact.',
  '["Je suis Ousmane DIENG, Développeur Web et Référent Digital basé à Guédiawaye, Dakar.", "Mon parcours associe le développement d''applications web et mobiles, le design graphique, la communication digitale et la gestion de projets numériques.", "Mes différentes formations et mes projets personnels et académiques m''ont permis de développer une vision polyvalente du numérique.", "J''aime comprendre les besoins, imaginer des solutions, concevoir des interfaces et participer à la réalisation de projets qui répondent à des problématiques concrètes.", "Ma démarche repose sur la créativité, la rigueur, l''analyse et l''envie d''apprendre continuellement."]'::jsonb,
  '[{"label":"Localisation","value":"Dakar, Sénégal","icon_key":"map-pin"},{"label":"Spécialité","value":"Développement Web","icon_key":"code"},{"label":"Domaine complémentaire","value":"Référent Digital","icon_key":"monitor"},{"label":"Objectif","value":"Opportunités professionnelles et collaborations freelance","icon_key":"target"}]'::jsonb,
  '[{"name":"Français","level":"Courant"},{"name":"Wolof","level":"Courant"},{"name":"Anglais","level":"Lu et écrit"}]'::jsonb,
  '[{"label":"Créativité","icon_key":"star"},{"label":"Esprit d''analyse","icon_key":"search"},{"label":"Rigueur","icon_key":"check-circle"},{"label":"Sens de l''organisation","icon_key":"layout"}]'::jsonb,
  'ousdieng018@gmail.com',
  '+221 77 866 70 02',
  'Guédiawaye, Dakar, Sénégal',
  '/images/ousprofile.jpeg',
  '/CVOusmaneDieng.pdf',
  'https://github.com/OusmaneCodeur',
  'https://www.linkedin.com/in/ousmane-dieng-2a43a5357/',
  true
)
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  professional_title = EXCLUDED.professional_title,
  presentation = EXCLUDED.presentation,
  hero_intro = EXCLUDED.hero_intro,
  about_paragraphs = EXCLUDED.about_paragraphs,
  about_facts = EXCLUDED.about_facts,
  languages = EXCLUDED.languages,
  qualities = EXCLUDED.qualities,
  email = EXCLUDED.email,
  phone = EXCLUDED.phone,
  location = EXCLUDED.location,
  avatar_path = EXCLUDED.avatar_path,
  cv_path = EXCLUDED.cv_path,
  github_url = EXCLUDED.github_url,
  linkedin_url = EXCLUDED.linkedin_url,
  is_published = EXCLUDED.is_published;

INSERT INTO public.portfolio_projects (
  slug,
  title,
  categories,
  category_label,
  description,
  details,
  image_path,
  features,
  method,
  contribution,
  technologies,
  demo_url,
  figma_url,
  display_order,
  is_published
)
VALUES
(
  'oneplace',
  'OnePlace',
  ARRAY['Développement Web'],
  'Développement Web',
  'Plateforme e-commerce inspirée des marketplaces modernes : découvrir, consulter et acheter différents produits en ligne.',
  'OnePlace est une plateforme e-commerce inspirée des marketplaces modernes. Le projet consiste à concevoir une solution permettant aux utilisateurs de découvrir, consulter et acheter différents produits en ligne. La plateforme intègre plusieurs fonctionnalités essentielles d''une expérience e-commerce : authentification des utilisateurs, gestion des produits, panier, commandes et administration.',
  '/images/OnePlace.png',
  '[]'::jsonb,
  '[]'::jsonb,
  ARRAY['Conception et développement de la plateforme, intégration des interfaces et participation à la mise en place des fonctionnalités principales.'],
  ARRAY['React', 'JavaScript', 'Node.js', 'Express.js', 'MongoDB'],
  NULL,
  NULL,
  1,
  true
),
(
  'gameflow',
  'GameFlow',
  ARRAY['Branding'],
  'Design graphique et projet digital',
  'Solution digitale imaginée pour accompagner les visiteurs et participants des Jeux Olympiques de la Jeunesse Dakar 2026.',
  'GameFlow est un projet de solution digitale imaginé pour accompagner les visiteurs et participants des Jeux Olympiques de la Jeunesse Dakar 2026. L''objectif est de proposer une expérience numérique facilitant l''accès aux informations et aux différents services liés à l''événement.',
  '/images/GameFlow.jpeg',
  '[]'::jsonb,
  '[]'::jsonb,
  ARRAY['Participation à la conception de l''identité visuelle.', 'Création des supports de communication.', 'Design graphique.', 'Collaboration en équipe.', 'Organisation et suivi des tâches selon une approche agile.'],
  ARRAY['Outils de design graphique', 'Outils collaboratifs et de gestion de projet'],
  NULL,
  NULL,
  2,
  true
),
(
  'toktok',
  'TOKTOK',
  ARRAY['Branding'],
  'Branding et design graphique',
  'Concept fictif de plateforme de restauration digitale, avec une identité visuelle complète déclinée sur plusieurs supports.',
  'TOKTOK est un concept fictif de plateforme de restauration digitale pour lequel j''ai réalisé une identité visuelle complète. Le travail a porté sur la création d''un univers graphique cohérent et son adaptation à différents supports de communication.',
  '/images/toktok.jpg',
  '[]'::jsonb,
  '[]'::jsonb,
  ARRAY['Conception du logo.', 'Création du moodboard.', 'Définition de la charte graphique.', 'Création de l''icône d''application.', 'Conception de cartes de visite.', 'Création de supports pour les réseaux sociaux.'],
  ARRAY['Adobe Illustrator', 'Adobe Photoshop', 'Figma'],
  NULL,
  NULL,
  3,
  true
),
(
  'xelcom',
  'Xel''Com',
  ARRAY['Communication digitale', 'Branding'],
  'Communication digitale et branding',
  'Projet d''agence de communication digitale : identité visuelle et présence sur les réseaux sociaux pensées pour la cohérence et la visibilité.',
  'Xel''Com est un projet d''agence de communication digitale dont l''identité visuelle et la présence sur les réseaux sociaux ont été conçues dans une logique de cohérence et de visibilité de marque.',
  '/images/LogoXel''Com.jpg',
  '[]'::jsonb,
  '[]'::jsonb,
  ARRAY['Conception de l''identité visuelle.', 'Création du logo.', 'Définition de la ligne éditoriale.', 'Élaboration d''une stratégie de communication.', 'Planification des publications.', 'Création de contenus.', 'Animation et gestion des communautés.'],
  ARRAY['Adobe Illustrator', 'Canva', 'Meta Business Suite', 'Agorapulse', 'Brand24'],
  NULL,
  NULL,
  4,
  true
),
(
  'qrcode',
  'QR Code Generator',
  ARRAY['Développement Web'],
  'Développement Web',
  'Application web qui génère rapidement des QR codes à partir du contenu saisi par l''utilisateur.',
  'QR Code Generator est une application web permettant de générer rapidement des QR codes à partir d''informations saisies par l''utilisateur. Le projet a été conçu pour proposer une interface simple, intuitive et accessible, permettant de transformer facilement un contenu en QR code.',
  '/images/QRCode.png',
  '["Saisie du contenu à convertir.", "Génération dynamique du QR code.", "Affichage du QR code généré.", "Interface simple et responsive."]'::jsonb,
  '[]'::jsonb,
  ARRAY['Conception de l''interface et développement de la logique de génération du QR code.'],
  ARRAY['HTML5', 'CSS3', 'JavaScript'],
  'https://code-qr-fwcnq6vlc-ousmane-diengs-projects.vercel.app/',
  NULL,
  5,
  true
),
(
  'ndakarou',
  'Ndakarou',
  ARRAY['UI/UX Design'],
  'UX/UI Design et étude académique',
  'Projet académique de conception d''une solution digitale aidant à trouver des activités selon ses envies, son budget et ses disponibilités.',
  'Ndakarou est un projet académique de conception d''une solution digitale dont l''objectif est d''aider les jeunes et les autres personnes à trouver des activités correspondant à leurs besoins, leurs envies, leur budget et leurs disponibilités. Le projet part d''une problématique concrète : permettre aux utilisateurs de découvrir plus facilement des activités adaptées à leur situation et à leurs préférences. Il s''agit d''une étude et d''une conception UX/UI, non d''une plateforme déployée.',
  '/images/ndakarou.png',
  '[]'::jsonb,
  '[["Empathie", "Comprendre les utilisateurs, leurs besoins et leurs difficultés."], ["Définition", "Identifier et reformuler la problématique principale."], ["Idéation", "Explorer plusieurs pistes de solutions."], ["Prototypage", "Concevoir les premières interfaces et représentations de la solution."], ["Test", "Recueillir des retours et identifier les améliorations possibles."]]'::jsonb,
  ARRAY['Étude UX/UI, analyse de la problématique, réflexion sur les besoins utilisateurs et conception de l''expérience et des interfaces de la solution.'],
  ARRAY['Figma', 'Design Thinking', 'Recherche utilisateur', 'Analyse UX', 'Conception UI', 'Prototypage'],
  NULL,
  'https://www.figma.com/proto/MxXnwmUYyIc3AKrFZmgz9V/Ndakarou-%E2%80%93-Interface-mobile?page-id=0%3A1&node-id=2-2&viewport=307%2C32%2C0.6&t=sjbSpfsaD81osf4f-1&scaling=scale-down&content-scaling=fixed&starting-point-node-id=2%3A2',
  6,
  true
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  categories = EXCLUDED.categories,
  category_label = EXCLUDED.category_label,
  description = EXCLUDED.description,
  details = EXCLUDED.details,
  image_path = EXCLUDED.image_path,
  features = EXCLUDED.features,
  method = EXCLUDED.method,
  contribution = EXCLUDED.contribution,
  technologies = EXCLUDED.technologies,
  demo_url = EXCLUDED.demo_url,
  figma_url = EXCLUDED.figma_url,
  display_order = EXCLUDED.display_order,
  is_published = EXCLUDED.is_published;

INSERT INTO public.portfolio_skills (
  id,
  category,
  title,
  description,
  icon_key,
  tools,
  display_order,
  is_published
)
VALUES
(
  'e620a545-9485-5c6f-8c48-562d60d7ed66',
  'Développement Web',
  'Développement Web',
  'Conception et développement d''interfaces et d''applications web.',
  'code',
  ARRAY['HTML5', 'CSS3', 'JavaScript', 'React.js', 'Tailwind CSS', 'Node.js', 'Express.js', 'MongoDB', 'MySQL', 'Git', 'GitHub'],
  1,
  true
),
(
  '56cf0448-a357-54c9-a452-862c679837bf',
  'Design graphique et UI/UX',
  'Design graphique et UI/UX',
  'Création d''identités visuelles, de supports graphiques et conception d''interfaces numériques.',
  'pen-tool',
  ARRAY['Adobe Illustrator', 'Adobe Photoshop', 'Figma', 'Canva'],
  2,
  true
),
(
  '42cf3d3f-0df0-5077-881e-56d88aeadec2',
  'Marketing et Communication digitale',
  'Marketing et Communication digitale',
  'Participation à la stratégie de communication, à la visibilité et à la présence digitale des marques.',
  'trending-up',
  ARRAY['Google Analytics', 'Meta Business Suite', 'Meta Ads Manager'],
  3,
  true
),
(
  '7cff97ba-8113-5560-afa4-63809b06eceb',
  'Community Management',
  'Community Management',
  'Gestion des réseaux sociaux, création de contenus et animation des communautés.',
  'users',
  ARRAY['Meta Business Suite', 'Agorapulse', 'Canva', 'Brand24'],
  4,
  true
),
(
  '73c27706-a1f6-5c90-ac16-950e1d175cb6',
  'Gestion de projets digitaux',
  'Gestion de projets digitaux',
  'Organisation, planification et suivi des tâches dans le cadre de projets numériques.',
  'layers',
  ARRAY['Trello', 'Slack', 'Jira', 'ClickUp'],
  5,
  true
),
(
  '7d9243fa-2495-5fc0-921e-2f9bafc195e6',
  'Bureautique et outils collaboratifs',
  'Bureautique et outils collaboratifs',
  'Maîtrise des outils de productivité et de travail collaboratif.',
  'file-text',
  ARRAY['Microsoft Office', 'Google Workspace', 'Notion'],
  6,
  true
),
(
  '459f7e67-acad-55b4-bbc7-0170d563c125',
  'Montage vidéo',
  'Montage vidéo',
  'Montage et production de contenus vidéo.',
  'video',
  ARRAY['Adobe Premiere Pro', 'Wondershare Filmora', 'DaVinci Resolve'],
  7,
  true
)
ON CONFLICT (id) DO UPDATE SET
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  icon_key = EXCLUDED.icon_key,
  tools = EXCLUDED.tools,
  display_order = EXCLUDED.display_order,
  is_published = EXCLUDED.is_published;

INSERT INTO public.portfolio_journey (
  id,
  entry_type,
  title,
  organization,
  location,
  period_label,
  start_date,
  end_date,
  is_current,
  description,
  display_order,
  is_published
)
VALUES
(
  'b7930e50-f73e-51c7-bde5-c380389f7e77',
  'education',
  'Licence en Informatique – Développement d''applications web et mobile',
  'Université Numérique Cheikh Hamidou Kane (UNCHK)',
  'Dakar, Sénégal',
  'Octobre 2022 – En cours',
  NULL,
  NULL,
  true,
  'Formation universitaire axée sur le développement d''applications web et mobiles.',
  1,
  true
),
(
  '285f67a7-3d06-5531-bfb5-b83594747b01',
  'education',
  'Certificat Professionnel – Référent Digital',
  'École du Code Sonatel Academy',
  'Dakar, Sénégal',
  'Février 2026 – En cours',
  NULL,
  NULL,
  true,
  'Formation axée sur la communication digitale, le design graphique, la création de contenus, la gestion de projets digitaux et les outils numériques.',
  2,
  true
),
(
  'daa536c9-0747-50f6-a00c-a615795316fc',
  'education',
  'Bootcamp – Développement Logiciel avec Compétences en Intelligence Artificielle',
  'GOMYCODE',
  'Dakar, Sénégal',
  'Août 2025 – Mars 2026',
  NULL,
  NULL,
  false,
  'Formation intensive en développement logiciel, développement web et découverte des applications de l''intelligence artificielle.',
  3,
  true
),
(
  'f61de5d0-a35e-5375-8587-25a7595d2686',
  'education',
  'Baccalauréat L2',
  'Lycée de Pikine',
  'Dakar, Sénégal',
  '2022',
  NULL,
  NULL,
  false,
  '',
  4,
  true
)
ON CONFLICT (id) DO UPDATE SET
  entry_type = EXCLUDED.entry_type,
  title = EXCLUDED.title,
  organization = EXCLUDED.organization,
  location = EXCLUDED.location,
  period_label = EXCLUDED.period_label,
  start_date = EXCLUDED.start_date,
  end_date = EXCLUDED.end_date,
  is_current = EXCLUDED.is_current,
  description = EXCLUDED.description,
  display_order = EXCLUDED.display_order,
  is_published = EXCLUDED.is_published;

-- Marque les sections dont le contenu a ete transfere. Les valeurs de
-- maintenance et de statut professionnel restent celles deja configurees.
INSERT INTO public.portfolio_settings (id, content_sources)
VALUES (
  1,
  '{"profile":true,"projects":true,"skills":true,"journey":true,"certifications":true,"resources":true}'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  content_sources = COALESCE(portfolio_settings.content_sources, '{}'::jsonb)
    || jsonb_build_object(
      'profile', COALESCE(portfolio_settings.content_sources -> 'profile', 'true'::jsonb),
      'projects', COALESCE(portfolio_settings.content_sources -> 'projects', 'true'::jsonb),
      'skills', COALESCE(portfolio_settings.content_sources -> 'skills', 'true'::jsonb),
      'journey', COALESCE(portfolio_settings.content_sources -> 'journey', 'true'::jsonb),
      'certifications', COALESCE(portfolio_settings.content_sources -> 'certifications', 'true'::jsonb),
      'resources', COALESCE(portfolio_settings.content_sources -> 'resources', 'true'::jsonb)
    );

COMMIT;
