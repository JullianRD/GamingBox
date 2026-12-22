// Catalogue de démo : œuvres réelles avec leurs identifiants chez la source
// (IGDB, TMDB, AniList, Open Library, Deezer). Les fiches sont marquées
// « detailed » : l'app ne rappelle pas l'API avant 30 jours.
// Les images ne sont pas renseignées : les couvertures de repli de Cocon s'affichent.

const g = (externalId, title, date, genres, metadata = {}) => ({ type: "game", source: "igdb", externalId, title, date, genres, metadata });
const m = (externalId, title, date, genres, directors, runtime) => ({
  type: "movie", source: "tmdb", externalId: `movie:${externalId}`, title, date, genres, metadata: { directors, runtime },
});
const s = (externalId, title, date, genres, directors, seasons, ongoing = false) => ({
  type: "series", source: "tmdb", externalId: `tv:${externalId}`, title, date, genres, metadata: { directors, seasons, ongoing },
});
const a = (externalId, title, date, genres, episodes, ongoing = false) => ({
  type: "anime", source: "anilist", externalId: externalId, title, date, genres, metadata: { episodes, ongoing },
});
const mg = (externalId, title, date, genres, volumes, ongoing = false) => ({
  type: "manga", source: "anilist", externalId: externalId, title, date, genres, metadata: { volumes, ongoing },
});
const b = (externalId, title, date, genres, authors, pages) => ({
  type: "book", source: "openlibrary", externalId, title, date, genres, metadata: { authors, pages },
});
const mu = (externalId, title, date, genres, artist, tracks) => ({
  type: "music", source: "deezer", externalId, title, date, genres, metadata: { artist, tracks },
});

export const CATALOG = [
  // Jeux
  g("1942", "The Witcher 3: Wild Hunt", "2015-05-19", ["RPG"]),
  g("113112", "Hades", "2020-09-17", ["Roguelike", "Action"]),
  g("119133", "Elden Ring", "2022-02-25", ["RPG", "Action"]),
  g("26758", "Hollow Knight", "2017-02-24", ["Metroidvania", "Plateforme"]),
  g("17000", "Stardew Valley", "2016-02-26", ["Simulation", "Cosy"]),
  g("205780", "Baldur's Gate 3", "2023-08-03", ["RPG", "Tactique"]),
  g("1020", "Grand Theft Auto V", "2013-09-17", ["Action", "Monde ouvert"]),
  g("7346", "The Legend of Zelda: Breath of the Wild", "2017-03-03", ["Aventure", "Monde ouvert"]),
  g("119388", "The Legend of Zelda: Tears of the Kingdom", "2023-05-12", ["Aventure", "Monde ouvert"]),
  g("1877", "Cyberpunk 2077", "2020-12-10", ["RPG", "Action"]),
  g("25076", "Red Dead Redemption 2", "2018-10-26", ["Action", "Western"]),
  g("103329", "Celeste", "2018-01-25", ["Plateforme", "Indé"]),
  g("115278", "Disco Elysium", "2019-10-15", ["RPG", "Narratif"]),
  g("11133", "Outer Wilds", "2019-05-28", ["Exploration", "Puzzle"]),
  g("72", "Portal 2", "2011-04-18", ["Puzzle"]),
  g("119171", "Animal Crossing: New Horizons", "2020-03-20", ["Simulation", "Cosy"]),
  g("136625", "Final Fantasy VII Remake", "2020-04-10", ["RPG"]),
  g("2155", "Dark Souls", "2011-09-22", ["RPG", "Action"]),
  g("121", "Minecraft", "2011-11-18", ["Bac à sable"]),
  g("19560", "God of War", "2018-04-20", ["Action", "Aventure"]),
  g("26192", "Persona 5 Royal", "2019-10-31", ["RPG", "JRPG"]),
  g("204350", "Balatro", "2024-02-20", ["Roguelike", "Cartes"]),
  g("230512", "Hades II", "2025-09-25", ["Roguelike", "Action"], { ongoing: true }),
  g("115", "League of Legends", "2009-10-27", ["MOBA", "Compétitif"], { ongoing: true }),

  // Films
  m("27205", "Inception", "2010-07-15", ["Science-fiction", "Action"], ["Christopher Nolan"], 148),
  m("496243", "Parasite", "2019-05-30", ["Thriller", "Drame"], ["Bong Joon-ho"], 132),
  m("129", "Le Voyage de Chihiro", "2001-07-20", ["Animation", "Fantastique"], ["Hayao Miyazaki"], 125),
  m("438631", "Dune", "2021-09-15", ["Science-fiction"], ["Denis Villeneuve"], 155),
  m("693134", "Dune : Deuxième partie", "2024-02-27", ["Science-fiction"], ["Denis Villeneuve"], 166),
  m("680", "Pulp Fiction", "1994-09-10", ["Crime"], ["Quentin Tarantino"], 154),
  m("155", "The Dark Knight", "2008-07-16", ["Action", "Crime"], ["Christopher Nolan"], 152),
  m("872585", "Oppenheimer", "2023-07-19", ["Drame", "Histoire"], ["Christopher Nolan"], 180),
  m("194", "Le Fabuleux Destin d'Amélie Poulain", "2001-04-25", ["Comédie", "Romance"], ["Jean-Pierre Jeunet"], 122),
  m("545611", "Everything Everywhere All at Once", "2022-03-24", ["Action", "Comédie"], ["Daniel Kwan", "Daniel Scheinert"], 140),
  m("8392", "Mon voisin Totoro", "1988-04-16", ["Animation", "Famille"], ["Hayao Miyazaki"], 86),
  m("603", "Matrix", "1999-03-30", ["Science-fiction", "Action"], ["Lana Wachowski", "Lilly Wachowski"], 136),
  m("77338", "Intouchables", "2011-11-02", ["Comédie", "Drame"], ["Olivier Nakache", "Éric Toledano"], 112),
  m("569094", "Spider-Man: Across the Spider-Verse", "2023-05-31", ["Animation", "Action"], ["Joaquim Dos Santos"], 140),
  m("238", "Le Parrain", "1972-03-14", ["Drame", "Crime"], ["Francis Ford Coppola"], 175),
  m("372058", "Your Name.", "2016-08-26", ["Animation", "Romance"], ["Makoto Shinkai"], 106),

  // Séries
  s("1396", "Breaking Bad", "2008-01-20", ["Drame", "Crime"], ["Vince Gilligan"], 5),
  s("94605", "Arcane", "2021-11-06", ["Animation", "Science-fiction"], ["Christian Linke", "Alex Yee"], 2),
  s("66732", "Stranger Things", "2016-07-15", ["Science-fiction", "Mystère"], ["Matt Duffer", "Ross Duffer"], 5),
  s("95396", "Severance", "2022-02-18", ["Thriller", "Science-fiction"], ["Dan Erickson"], 2, true),
  s("100088", "The Last of Us", "2023-01-15", ["Drame", "Science-fiction"], ["Craig Mazin", "Neil Druckmann"], 2, true),
  s("136315", "The Bear", "2022-06-23", ["Comédie", "Drame"], ["Christopher Storer"], 4, true),
  s("1399", "Game of Thrones", "2011-04-17", ["Fantastique", "Drame"], ["David Benioff", "D. B. Weiss"], 8),
  s("82856", "The Mandalorian", "2019-11-12", ["Science-fiction", "Aventure"], ["Jon Favreau"], 3),
  s("1668", "Friends", "1994-09-22", ["Comédie"], ["David Crane", "Marta Kauffman"], 10),
  s("87108", "Chernobyl", "2019-05-06", ["Drame", "Histoire"], ["Craig Mazin"], 1),

  // Animés
  a("154587", "Frieren", "2023-09-29", ["Aventure", "Fantastique"], 28),
  a("16498", "L'Attaque des Titans", "2013-04-07", ["Action", "Drame"], 25),
  a("1", "Cowboy Bebop", "1998-04-03", ["Science-fiction", "Action"], 26),
  a("5114", "Fullmetal Alchemist: Brotherhood", "2009-04-05", ["Action", "Aventure"], 64),
  a("21", "One Piece", "1999-10-20", ["Action", "Aventure"], 1100, true),
  a("113415", "Jujutsu Kaisen", "2020-10-03", ["Action", "Surnaturel"], 24),
  a("101922", "Demon Slayer", "2019-04-06", ["Action", "Surnaturel"], 26),
  a("1535", "Death Note", "2006-10-04", ["Thriller", "Surnaturel"], 37),
  a("140960", "Spy x Family", "2022-04-09", ["Comédie", "Action"], 25),
  a("21459", "My Hero Academia", "2016-04-03", ["Action"], 13),
  a("20954", "Haikyu!!", "2014-04-06", ["Sport", "Comédie"], 25),
  a("127230", "Chainsaw Man", "2022-10-12", ["Action", "Horreur"], 12),

  // Mangas
  mg("30002", "Berserk", "1989-08-25", ["Dark fantasy"], 42, true),
  mg("30013", "One Piece", "1997-07-22", ["Aventure", "Action"], 110, true),
  mg("53390", "L'Attaque des Titans", "2009-09-09", ["Action", "Drame"], 34),
  mg("30656", "Vagabond", "1998-09-03", ["Historique", "Seinen"], 37),
  mg("105398", "Chainsaw Man", "2018-12-03", ["Action", "Horreur"], 20, true),
  mg("101517", "Jujutsu Kaisen", "2018-03-05", ["Action", "Surnaturel"], 30),
  mg("30001", "Monster", "1994-12-05", ["Thriller", "Seinen"], 18),
  mg("30044", "Naruto", "1999-09-21", ["Action", "Shonen"], 72),
  mg("118586", "Frieren", "2020-04-28", ["Fantastique"], 14, true),
  mg("85486", "Blue Lock", "2018-08-01", ["Sport"], 31, true),

  // Livres
  b("OL893415W", "Dune", "1965-08-01", ["Science-fiction"], ["Frank Herbert"], 612),
  b("OL1168083W", "1984", "1949-06-08", ["Dystopie"], ["George Orwell"], 328),
  b("OL27448W", "Le Seigneur des anneaux", "1954-07-29", ["Fantasy"], ["J. R. R. Tolkien"], 1216),
  b("OL82563W", "Harry Potter à l'école des sorciers", "1997-06-26", ["Fantasy", "Jeunesse"], ["J. K. Rowling"], 320),
  b("OL17930368W", "Sapiens", "2011-01-01", ["Essai", "Histoire"], ["Yuval Noah Harari"], 512),
  b("OL66554W", "Le Petit Prince", "1943-04-06", ["Conte"], ["Antoine de Saint-Exupéry"], 96),
  b("OL1914022W", "L'Étranger", "1942-05-19", ["Roman"], ["Albert Camus"], 186),
  b("OL5735363W", "Projet Dernière Chance", "2021-05-04", ["Science-fiction"], ["Andy Weir"], 496),
  b("OL20893680W", "Le Problème à trois corps", "2008-01-01", ["Science-fiction"], ["Liu Cixin"], 432),
  b("OL15358691W", "La Horde du Contrevent", "2004-01-01", ["Fantasy"], ["Alain Damasio"], 704),
  b("OL7353617W", "Les Misérables", "1862-01-01", ["Classique"], ["Victor Hugo"], 1900),
  b("OL20974899W", "Atomic Habits", "2018-10-16", ["Développement personnel"], ["James Clear"], 320),

  // Musique (albums)
  mu("302127", "Discovery", "2001-03-12", ["Électro"], "Daft Punk", 14),
  mu("6575789", "Random Access Memories", "2013-05-17", ["Électro", "Disco"], "Daft Punk", 13),
  mu("12047952", "To Pimp a Butterfly", "2015-03-15", ["Rap"], "Kendrick Lamar", 16),
  mu("1121182", "Abbey Road", "1969-09-26", ["Rock"], "The Beatles", 17),
  mu("103248", "OK Computer", "1997-05-21", ["Rock alternatif"], "Radiohead", 12),
  mu("42813181", "Civilisation", "2021-10-29", ["Rap"], "Orelsan", 16),
  mu("302205", "Rumours", "1977-02-04", ["Rock"], "Fleetwood Mac", 11),
  mu("75621062", "Un Verano Sin Ti", "2022-05-06", ["Reggaeton"], "Bad Bunny", 23),
  mu("1440807", "Melodrama", "2017-06-16", ["Pop"], "Lorde", 11),
  mu("595136542", "Hit Me Hard and Soft", "2024-05-17", ["Pop"], "Billie Eilish", 10),
];

// Personnages et chansons rattachés à quelques œuvres (pour la fiche et les favoris)
export const ENTITIES = [
  { item: ["igdb", "113112"], kind: "character", names: ["Zagreus", "Mégère", "Thanatos", "Nyx", "Hadès", "Cerbère"] },
  { item: ["anilist", "154587"], kind: "character", names: ["Frieren", "Fern", "Stark", "Himmel", "Heiter"] },
  { item: ["anilist", "1"], kind: "character", names: ["Spike Spiegel", "Faye Valentine", "Jet Black", "Ed", "Ein"] },
  { item: ["tmdb", "tv:94605"], kind: "character", names: ["Vi", "Jinx", "Caitlyn", "Jayce", "Viktor"] },
  { item: ["anilist", "16498"], kind: "song", names: ["Guren no Yumiya", "Jiyuu no Tsubasa", "Shinzou wo Sasageyo!"] },
];
