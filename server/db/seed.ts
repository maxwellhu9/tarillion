/**
 * Seeds categories, prompts and answers with UNC trivia.
 *
 * Run with:  npm run db:seed
 * Safe to re-run: it adds prompts that aren't in the database yet and updates
 * daily dates, but never touches existing answers or anyone's games.
 *
 * To wipe all categories, prompts and answers (and every game played on them)
 * and start over:  npm run db:seed -- --reset
 *
 * To check the seed without touching the database:  npm run db:seed -- --check
 *
 * To add a prompt: add it to `prompts` below with a free daily slot (or no
 * `daily` for Unlimited-only) and exactly one Golden Ram with rarity 90+.
 *
 * Sources (checked Nov/Dec 2026):
 * - Residence halls: housing.unc.edu "What's My Address" + Wikipedia "UNC-Chapel Hill student housing"
 * - Basketball: Wikipedia "List of North Carolina Tar Heels basketball honorees"
 * - Chancellors: Wikipedia "List of leaders of the University of North Carolina at Chapel Hill"
 * - Venues: goheels.com facilities + Wikipedia "North Carolina Tar Heels sports venues"
 * - Libraries: library.unc.edu
 * - ACC, UNC System schools/presidents, NC counties: Wikipedia
 * - Coaches, Final Fours, championship years, varsity sports: Wikipedia
 * - Schools and colleges: unc.edu/academics
 * - Bus routes: Wikipedia "Chapel Hill Transit"
 */

import "dotenv/config";
import { client, db } from "./index";
import { eq } from "drizzle-orm";
import { matchAnswer } from "../api/scoring";
import { answersTable, categoriesTable, promptsTable } from "./schema";

type SeedAnswer = {
  text: string;
  aliases?: string[];
  /** 1–100 starting guess at how obscure this is. */
  rarity: number;
  golden?: boolean;
};

type SeedPrompt = {
  category: string;
  question: string;
  /** Daily slot: [date, position 1–3]. Omit for Unlimited-only prompts. */
  daily?: [date: string, position: 1 | 2 | 3];
  answers: SeedAnswer[];
};

const categories = [
  { slug: "campus", name: "Campus", description: "Buildings, dorms, quads and landmarks" },
  { slug: "sports", name: "Sports", description: "Tar Heel athletics, past and present" },
  { slug: "history", name: "History", description: "People and moments that shaped Carolina" },
  { slug: "academics", name: "Academics", description: "Schools, libraries and classes" },
  { slug: "dining", name: "Dining & Franklin St", description: "Where Tar Heels eat" },
  { slug: "chapel-hill", name: "Chapel Hill", description: "The town around the university" },
];

/** A residence hall, also accepted with "Hall" / "Residence Hall" after it or its nicknames. */
const hall = (text: string, rarity: number, extra: { nicknames?: string[]; golden?: boolean } = {}): SeedAnswer => {
  const names = [text, ...(extra.nicknames ?? [])];
  return {
    text,
    aliases: [...names.slice(1), ...names.flatMap((n) => [`${n} Residence Hall`, `${n} Hall`])],
    rarity,
    golden: extra.golden,
  };
};

type Person = [name: string, rarity: number, aliases?: string[]];

/**
 * People answers. A bare last name is accepted when no one else in the list
 * shares it (so "Jordan" alone can't match two players).
 */
function people(list: Person[], golden: Person): SeedAnswer[] {
  const all = [...list, golden];
  const last = (n: string) => n.replace(/ (II|III|Jr\.?)$/, "").split(" ").slice(-1)[0];
  return all.map(([name, rarity, aliases = []]) => {
    const surname = last(name);
    const unique = all.filter(([n]) => last(n) === surname).length === 1;
    return {
      text: name,
      aliases: [...aliases, ...(unique ? [surname] : [])],
      rarity,
      golden: name === golden[0],
    };
  });
}

/** Year answers, e.g. championship years. */
function years(list: [year: number, rarity: number][], golden: [year: number, rarity: number]): SeedAnswer[] {
  return [...list, golden].map(([year, rarity]) => ({ text: String(year), rarity, golden: year === golden[0] }));
}

const NC_COUNTIES = [
  "Alamance", "Alexander", "Alleghany", "Anson", "Ashe", "Avery", "Beaufort", "Bertie", "Bladen", "Brunswick",
  "Buncombe", "Burke", "Cabarrus", "Caldwell", "Camden", "Carteret", "Caswell", "Catawba", "Chatham", "Cherokee",
  "Chowan", "Clay", "Cleveland", "Columbus", "Craven", "Cumberland", "Currituck", "Dare", "Davidson", "Davie",
  "Duplin", "Durham", "Edgecombe", "Forsyth", "Franklin", "Gaston", "Gates", "Graham", "Granville", "Greene",
  "Guilford", "Halifax", "Harnett", "Haywood", "Henderson", "Hertford", "Hoke", "Hyde", "Iredell", "Jackson",
  "Johnston", "Jones", "Lee", "Lenoir", "Lincoln", "Macon", "Madison", "Martin", "McDowell", "Mecklenburg",
  "Mitchell", "Montgomery", "Moore", "Nash", "New Hanover", "Northampton", "Onslow", "Orange", "Pamlico", "Pasquotank",
  "Pender", "Perquimans", "Person", "Pitt", "Polk", "Randolph", "Richmond", "Robeson", "Rockingham", "Rowan",
  "Rutherford", "Sampson", "Scotland", "Stanly", "Stokes", "Surry", "Swain", "Transylvania", "Tyrrell", "Union",
  "Vance", "Wake", "Warren", "Washington", "Watauga", "Wayne", "Wilkes", "Wilson", "Yadkin", "Yancey",
];

/** Counties most players will think of first; every other county starts at 70. */
const COMMON_COUNTIES: Record<string, number> = {
  Wake: 5, Orange: 5, Durham: 5, Mecklenburg: 10, Guilford: 15, Forsyth: 20, Buncombe: 25,
  Chatham: 25, Alamance: 30, "New Hanover": 30, Cumberland: 35, Johnston: 40, Pitt: 40,
  Dare: 40, Watauga: 45, Union: 45, Cabarrus: 45, Gaston: 50, Brunswick: 50, Onslow: 50,
};

const prompts: SeedPrompt[] = [
  {
    category: "campus",
    question: "Name a UNC residence hall",
    daily: ["2026-11-24", 1],
    answers: [
      hall("Hinton James", 10, { nicknames: ["HoJo"] }),
      hall("Ehringhaus", 15, { nicknames: ["Ehaus"] }),
      hall("Craige", 20),
      hall("Morrison", 20),
      hall("Koury", 30),
      hall("Horton", 35),
      hall("Hardin", 40),
      hall("Craige North", 90, { golden: true }),
      hall("Carmichael", 35),
      hall("Parker", 50),
      hall("Avery", 50),
      hall("Teague", 55),
      hall("Old East", 30),
      hall("Old West", 35),
      hall("Grimes", 60),
      hall("Manly", 60),
      hall("Mangum", 55),
      hall("Ruffin", 55),
      hall("Graham", 60),
      hall("Lewis", 60),
      hall("Everett", 55),
      hall("Stacy", 65),
      hall("McClinton", 60, { nicknames: ["Aycock"] }),
      hall("Spencer", 60),
      hall("Kenan", 55),
      hall("Alderman", 65),
      hall("McIver", 60),
      hall("Cobb", 50),
      hall("Connor", 60),
      hall("Winston", 60),
      hall("Alexander", 65),
      hall("Joyner", 65),
    ],
  },
  {
    category: "sports",
    question: "Name a UNC men's basketball player whose number is retired",
    daily: ["2026-11-24", 2],
    answers: [
      { text: "Michael Jordan", aliases: ["Jordan", "MJ"], rarity: 5 },
      { text: "James Worthy", aliases: ["Worthy"], rarity: 30 },
      { text: "Tyler Hansbrough", aliases: ["Hansbrough", "Psycho T"], rarity: 25 },
      { text: "Antawn Jamison", aliases: ["Jamison"], rarity: 45 },
      { text: "Phil Ford", aliases: ["Ford"], rarity: 55 },
      { text: "Lennie Rosenbluth", aliases: ["Rosenbluth"], rarity: 75 },
      { text: "George Glamack", aliases: ["Glamack"], rarity: 90 },
      { text: "Jack Cobb", aliases: ["Cobb"], rarity: 95, golden: true },
    ],
  },
  {
    category: "history",
    question: "Name a chancellor of UNC-Chapel Hill",
    daily: ["2026-11-24", 3],
    answers: [
      { text: "Lee Roberts", aliases: ["Roberts"], rarity: 10 },
      { text: "Kevin Guskiewicz", aliases: ["Guskiewicz", "Guskiewiecz"], rarity: 30 },
      { text: "Carol Folt", aliases: ["Folt", "Carol L. Folt"], rarity: 45 },
      { text: "Holden Thorp", aliases: ["Thorp", "Herbert Holden Thorp"], rarity: 60 },
      { text: "James Moeser", aliases: ["Moeser"], rarity: 70 },
      { text: "Michael Hooker", aliases: ["Hooker"], rarity: 75 },
      { text: "William McCoy", aliases: ["McCoy", "William Octavius McCoy"], rarity: 90 },
      { text: "Paul Hardin III", aliases: ["Paul Hardin", "Hardin"], rarity: 80 },
      { text: "Christopher Fordham", aliases: ["Fordham", "Christopher Columbus Fordham"], rarity: 80 },
      { text: "Ferebee Taylor", aliases: ["Nelson Ferebee Taylor", "Taylor"], rarity: 85 },
      { text: "Carlyle Sitterson", aliases: ["Sitterson", "Joseph Carlyle Sitterson"], rarity: 75 },
      { text: "Paul Sharp", aliases: ["Paul Frederick Sharp", "Sharp"], rarity: 95, golden: true },
      { text: "William Aycock", aliases: ["Aycock", "William Brantley Aycock", "Bill Aycock"], rarity: 85 },
      { text: "Robert House", aliases: ["Robert Burton House", "House"], rarity: 85 },
    ],
  },
  {
    category: "sports",
    question: "Name a venue that has hosted Tar Heel athletics",
    daily: ["2026-11-25", 1],
    answers: [
      { text: "Dean E. Smith Center", aliases: ["Dean Smith Center", "Smith Center", "Dean Dome"], rarity: 5 },
      { text: "Kenan Stadium", aliases: ["Kenan Memorial Stadium", "Kenan"], rarity: 10 },
      { text: "Carmichael Arena", aliases: ["Carmichael", "Carmichael Auditorium"], rarity: 35 },
      { text: "Boshamer Stadium", aliases: ["Boshamer", "The Bosh"], rarity: 45 },
      { text: "Fetzer Field", aliases: ["Fetzer"], rarity: 55 },
      { text: "Dorrance Field", aliases: ["Dorrance"], rarity: 60 },
      { text: "Woollen Gymnasium", aliases: ["Woollen Gym", "Woollen"], rarity: 65 },
      { text: "Finley Golf Course", aliases: ["Finley"], rarity: 70 },
      { text: "Eddie Smith Field House", aliases: ["Eddie Smith"], rarity: 85 },
      { text: "Henry Stadium", aliases: ["Francis E. Henry Stadium"], rarity: 85 },
      { text: "Anderson Stadium", aliases: ["Anderson Softball Stadium"], rarity: 75 },
      { text: "Koury Natatorium", aliases: ["Koury Nat", "Natatorium"], rarity: 75 },
      { text: "Cone-Kenfield Tennis Center", aliases: ["Cone Kenfield", "Kenfield"], rarity: 85 },
      { text: "Bynum Gymnasium", aliases: ["Bynum Gym", "Bynum Hall", "Bynum"], rarity: 90 },
      { text: "The Tin Can", aliases: ["Tin Can"], rarity: 95, golden: true },
    ],
  },
  {
    category: "academics",
    question: "Name a library at UNC-Chapel Hill",
    daily: ["2026-11-25", 2],
    answers: [
      { text: "Davis Library", aliases: ["Davis", "Walter Royal Davis Library"], rarity: 5 },
      { text: "Undergraduate Library", aliases: ["House Undergraduate Library", "UL", "House Library", "R.B. House"], rarity: 20 },
      { text: "Wilson Library", aliases: ["Wilson", "Louis Round Wilson Library"], rarity: 25 },
      { text: "Health Sciences Library", aliases: ["HSL"], rarity: 50 },
      { text: "Kenan Science Library", aliases: ["Kenan Science", "Science Library"], rarity: 60 },
      { text: "Law Library", aliases: ["Kathrine R. Everett Law Library", "Everett Law Library"], rarity: 70 },
      { text: "Music Library", rarity: 75 },
      { text: "Sloane Art Library", aliases: ["Art Library", "Sloane Art"], rarity: 75 },
      { text: "Park Library", aliases: ["Park"], rarity: 85 },
      { text: "SILS Library", aliases: ["School of Information and Library Science Library", "Manning Hall Library"], rarity: 85 },
      { text: "Stone Center Library", aliases: ["Stone Center"], rarity: 90, golden: true },
    ],
  },
  {
    category: "sports",
    question: "Name a year UNC won the men's basketball national championship",
    daily: ["2026-11-25", 3],
    answers: [
      { text: "2017", rarity: 15 },
      { text: "2009", rarity: 20 },
      { text: "2005", rarity: 25 },
      { text: "1982", rarity: 35 },
      { text: "1993", rarity: 40 },
      { text: "1957", rarity: 65 },
      // Helms Foundation title, awarded retroactively.
      { text: "1924", rarity: 95, golden: true },
    ],
  },
  {
    category: "sports",
    question: "Name a UNC men's basketball player with an honored or retired jersey",
    daily: ["2026-12-05", 3],
    answers: [
      ...[
        ["Michael Jordan", 5], ["James Worthy", 20], ["Vince Carter", 15], ["Tyler Hansbrough", 20],
        ["Sam Perkins", 40], ["Antawn Jamison", 35], ["Rasheed Wallace", 35], ["Jerry Stackhouse", 35],
        ["Phil Ford", 50], ["Ty Lawson", 40], ["Raymond Felton", 40], ["Sean May", 45],
        ["Harrison Barnes", 35], ["Tyler Zeller", 50], ["Marcus Paige", 45], ["Joel Berry II", 45],
        ["Justin Jackson", 45], ["Brice Johnson", 50], ["R. J. Davis", 40], ["Wayne Ellington", 50],
        ["Rashad McCants", 55], ["Brendan Haywood", 55], ["Joseph Forte", 70], ["Eric Montross", 50],
        ["Donald Williams", 70], ["George Lynch", 65], ["J.R. Reid", 65], ["Kenny Smith", 50],
        ["Brad Daugherty", 55], ["Al Wood", 80], ["Mike O'Koren", 80], ["Walter Davis", 65],
        ["Mitch Kupchak", 70], ["Bobby Jones", 75], ["Tommy LaGarde", 85], ["Bob McAdoo", 60],
        ["Dennis Wuycik", 90], ["Bill Chamberlain", 85], ["Charlie Scott", 60], ["Larry Miller", 75],
        ["Bob Lewis", 85], ["Billy Cunningham", 60], ["Larry Brown", 60], ["Doug Moe", 75],
        ["York Larese", 90], ["Lee Shaffer", 90], ["Tommy Kearns", 85], ["Pete Brennan", 85],
        ["Lennie Rosenbluth", 70], ["John Dillon", 92], ["Jim Jordan", 92], ["George Glamack", 90],
        ["Jack Cobb", 92],
      ].map(([text, rarity], _i, all) => {
        // Accept a bare last name only when no other honoree shares it (Jordan, Davis).
        const last = (n: string) => n.replace(/ (II|III)$/, "").split(" ").slice(-1)[0];
        const surname = last(text as string);
        const unique = all.filter(([n]) => last(n as string) === surname).length === 1;
        return { text: text as string, aliases: unique ? [surname] : [], rarity: rarity as number };
      }),
      { text: "Cartwright Carmichael", aliases: ["Carmichael"], rarity: 97, golden: true },
    ],
  },
  // ---------- Dec 1 ----------
  {
    category: "sports",
    question: "Name a head coach of UNC men's basketball",
    daily: ["2026-12-01", 1],
    answers: people([
      ["Dean Smith", 5], ["Roy Williams", 5], ["Hubert Davis", 10], ["Michael Malone", 20],
      ["Bill Guthridge", 45], ["Matt Doherty", 40], ["Frank McGuire", 55], ["Tom Scott", 85],
      ["Ben Carnevale", 85], ["Bill Lange", 88], ["Walter Skidmore", 90], ["Bo Shepard", 90],
      ["James Ashmore", 92], ["Harlan Sanborn", 92], ["Monk McDonald", 92], ["Norman Shepard", 90],
      ["Fred Boye", 92], ["Howell Peacock", 92], ["Charles Doak", 92],
    ], ["Nat Cartmell", 95, ["Nathaniel Cartmell"]]),
  },
  {
    category: "academics",
    question: "Name a school in the UNC System",
    daily: ["2026-12-01", 2],
    answers: [
      { text: "UNC-Chapel Hill", aliases: ["UNC", "Chapel Hill", "University of North Carolina at Chapel Hill", "Carolina"], rarity: 5 },
      { text: "NC State", aliases: ["North Carolina State", "North Carolina State University", "State"], rarity: 5 },
      { text: "Appalachian State", aliases: ["App State", "App", "Appalachian State University"], rarity: 10 },
      { text: "East Carolina", aliases: ["ECU", "East Carolina University"], rarity: 10 },
      { text: "UNC Charlotte", aliases: ["Charlotte", "UNCC", "University of North Carolina at Charlotte"], rarity: 10 },
      { text: "UNC Greensboro", aliases: ["Greensboro", "UNCG", "University of North Carolina at Greensboro"], rarity: 15 },
      { text: "UNC Wilmington", aliases: ["Wilmington", "UNCW", "University of North Carolina Wilmington"], rarity: 15 },
      { text: "NC A&T", aliases: ["A&T", "NCAT", "North Carolina A&T", "North Carolina A&T State University"], rarity: 25 },
      { text: "NC Central", aliases: ["NCCU", "North Carolina Central", "North Carolina Central University"], rarity: 30 },
      { text: "UNC Asheville", aliases: ["Asheville", "UNCA", "University of North Carolina at Asheville"], rarity: 30 },
      { text: "Western Carolina", aliases: ["WCU", "Western Carolina University"], rarity: 35 },
      { text: "Winston-Salem State", aliases: ["WSSU", "Winston-Salem State University"], rarity: 50 },
      { text: "UNC Pembroke", aliases: ["Pembroke", "UNCP", "University of North Carolina at Pembroke"], rarity: 50 },
      { text: "Fayetteville State", aliases: ["Fayetteville State University"], rarity: 55 },
      { text: "UNC School of the Arts", aliases: ["UNCSA", "School of the Arts", "University of North Carolina School of the Arts"], rarity: 65 },
      { text: "Elizabeth City State", aliases: ["ECSU", "Elizabeth City State University"], rarity: 70 },
      { text: "NC School of Science and Mathematics", aliases: ["NCSSM", "Science and Math", "North Carolina School of Science and Mathematics", "School of Science and Math"], rarity: 92, golden: true },
    ],
  },
  {
    category: "chapel-hill",
    question: "Name a Chapel Hill Transit bus route",
    daily: ["2026-12-01", 3],
    answers: [
      ["NS", 10], ["U", 15], ["RU", 15], ["A", 30], ["J", 30], ["D", 30], ["CM", 40], ["CW", 40],
      ["NU", 40], ["CL", 45], ["N", 45], ["S", 45], ["F", 50], ["G", 50], ["T", 50], ["HS", 55],
      ["B", 60], ["C", 60], ["FCX", 80], ["JFX", 85], ["CCX", 92],
    ].map(([route, rarity]) => ({
      text: route as string,
      aliases: [`${route} route`, `${route} bus`],
      rarity: rarity as number,
      golden: route === "CCX",
    })),
  },
  // ---------- Dec 2 ----------
  {
    category: "sports",
    question: "Name another school in the ACC",
    daily: ["2026-12-02", 1],
    answers: [
      { text: "Duke", aliases: ["Duke University"], rarity: 5 },
      { text: "NC State", aliases: ["North Carolina State", "State"], rarity: 5 },
      { text: "Wake Forest", aliases: ["Wake"], rarity: 10 },
      { text: "Virginia", aliases: ["UVA", "University of Virginia"], rarity: 15 },
      { text: "Clemson", rarity: 15 },
      { text: "Virginia Tech", aliases: ["VT"], rarity: 20 },
      { text: "Florida State", aliases: ["FSU"], rarity: 20 },
      { text: "Miami", aliases: ["University of Miami", "The U"], rarity: 25 },
      { text: "Georgia Tech", aliases: ["GT"], rarity: 25 },
      { text: "Louisville", rarity: 30 },
      { text: "Syracuse", rarity: 35 },
      { text: "Pittsburgh", aliases: ["Pitt"], rarity: 35 },
      { text: "Boston College", aliases: ["BC"], rarity: 40 },
      { text: "Notre Dame", rarity: 40 },
      { text: "Stanford", rarity: 55 },
      { text: "California", aliases: ["Cal", "Berkeley", "UC Berkeley"], rarity: 60 },
      { text: "SMU", aliases: ["Southern Methodist", "Southern Methodist University"], rarity: 92, golden: true },
    ],
  },
  {
    category: "history",
    question: "Name a president of UNC from before 1931",
    daily: ["2026-12-02", 2],
    answers: people([
      ["Harry Woodburn Chase", 50], ["Kemp Plummer Battle", 55], ["Edward Kidder Graham", 55],
      ["Joseph Caldwell", 60], ["David Lowry Swain", 60], ["Francis Preston Venable", 60],
      ["George Tayloe Winston", 70], ["Edwin Anderson Alderman", 70], ["Elisha Mitchell", 75],
      ["Marvin Hendrix Stacy", 75], ["Charles Phillips", 90], ["Robert Hett Chapman", 92],
    ], ["Solomon Pool", 95]),
  },
  {
    category: "academics",
    question: "Name a school or college at UNC-Chapel Hill",
    daily: ["2026-12-02", 3],
    answers: [
      { text: "Kenan-Flagler Business School", aliases: ["Kenan-Flagler", "Business School", "KFBS"], rarity: 5 },
      { text: "College of Arts and Sciences", aliases: ["Arts and Sciences"], rarity: 10 },
      { text: "School of Law", aliases: ["Law School", "UNC Law", "Law"], rarity: 15 },
      { text: "School of Medicine", aliases: ["Medical School", "Med School", "Medicine"], rarity: 15 },
      { text: "Hussman School of Journalism and Media", aliases: ["Hussman", "Journalism School", "J-School", "School of Journalism"], rarity: 25 },
      { text: "Gillings School of Global Public Health", aliases: ["Gillings", "School of Public Health", "Public Health"], rarity: 30 },
      { text: "School of Nursing", aliases: ["Nursing", "Nursing School"], rarity: 35 },
      { text: "Adams School of Dentistry", aliases: ["School of Dentistry", "Dental School", "Dentistry"], rarity: 40 },
      { text: "Eshelman School of Pharmacy", aliases: ["School of Pharmacy", "Pharmacy School", "Pharmacy"], rarity: 40 },
      { text: "School of Education", aliases: ["Education"], rarity: 45 },
      { text: "The Graduate School", aliases: ["Graduate School", "Grad School"], rarity: 50 },
      { text: "School of Social Work", aliases: ["Social Work"], rarity: 55 },
      { text: "School of Government", aliases: ["Government"], rarity: 70 },
      { text: "School of Information and Library Science", aliases: ["SILS", "Information and Library Science"], rarity: 70 },
      { text: "School of Data Science and Society", aliases: ["Data Science and Society", "Data Science"], rarity: 75 },
      { text: "Summer School", rarity: 85 },
      { text: "School of Civic Life and Leadership", aliases: ["Civic Life and Leadership", "Civic Life"], rarity: 92, golden: true },
    ],
  },
  // ---------- Dec 3 ----------
  {
    category: "sports",
    question: "Name a year UNC men's basketball made the Final Four",
    daily: ["2026-12-03", 1],
    answers: years(
      [[2017, 15], [2022, 15], [2009, 20], [2005, 20], [2016, 25], [2008, 30], [1993, 35], [1982, 35],
       [2000, 50], [1998, 55], [1997, 55], [1995, 60], [1991, 60], [1981, 65], [1977, 65], [1957, 60],
       [1972, 75], [1969, 75], [1968, 75], [1967, 75]],
      [1946, 95],
    ),
  },
  {
    category: "chapel-hill",
    question: "Name a county that borders Orange County, NC",
    daily: ["2026-12-03", 2],
    answers: [
      ["Durham", 10], ["Chatham", 20], ["Alamance", 25], ["Person", 55], ["Caswell", 92],
    ].map(([county, rarity]) => ({
      text: county as string,
      aliases: [`${county} County`],
      rarity: rarity as number,
      golden: county === "Caswell",
    })),
  },
  {
    category: "sports",
    question: "Name a year UNC women's soccer won the national championship",
    daily: ["2026-12-03", 3],
    answers: years(
      [[2024, 15], [2012, 30], [2009, 40], [2008, 40], [2006, 45], [2003, 50], [2000, 55], [1999, 60],
       [1997, 65], [1996, 65], [1994, 70], [1993, 70], [1992, 70], [1991, 70], [1990, 75], [1989, 75],
       [1988, 75], [1987, 80], [1986, 80], [1984, 85], [1983, 85]],
      [1982, 92],
    ),
  },
  // ---------- Dec 4 ----------
  {
    category: "sports",
    question: "Name a head coach of UNC football",
    daily: ["2026-12-04", 1],
    answers: [
      ...people([
        ["Mack Brown", 5], ["Bill Belichick", 5], ["Larry Fedora", 20], ["Butch Davis", 25],
        ["John Bunting", 40], ["Bill Dooley", 55], ["Dick Crum", 60], ["Carl Torbush", 60],
        ["Freddie Kitchens", 65], ["Everett Withers", 70], ["Carl Snavely", 75], ["Jim Tatum", 80],
        ["Jim Hickey", 85], ["George Barclay", 85], ["Raymond Wolf", 85], ["Chuck Collins", 88],
        ["Gene McEver", 90], ["Tom Young", 90], ["Myron Fuller", 92], ["Thomas Campbell", 92],
        ["Thomas Trenchard", 92], ["C. W. Martin", 92], ["Arthur Brides", 92], ["Edward Greene", 92],
        ["Otis Lamson", 92], ["Willis Kienholz", 92], ["Bill Warner", 92], ["R. R. Brown", 92],
        ["Herman Olcott", 92], ["Charles Jenkins", 92], ["William Reynolds", 92],
        ["Gordon Johnston", 92], ["Vernon Irvine", 92], ["William Cook", 92],
      ], ["Branch Bocock", 95]),
      // Co-coaches, 1921–1925; Fetzer Field is named after them.
      { text: "Bill and Bob Fetzer", aliases: ["Bill Fetzer", "Bob Fetzer", "Fetzer", "The Fetzers"], rarity: 80 },
    ],
  },
  {
    category: "history",
    question: "Name a president of the UNC System (1930 to today)",
    daily: ["2026-12-04", 2],
    answers: people([
      ["Peter Hans", 15], ["Margaret Spellings", 25], ["Erskine Bowles", 30], ["William Friday", 35, ["Bill Friday"]],
      ["Tom Ross", 45, ["Thomas Ross"]], ["Frank Porter Graham", 45, ["Frank Graham"]], ["Molly Broad", 55, ["Molly Corbett Broad"]],
      ["C. D. Spangler", 60, ["Dick Spangler", "Clemmie Spangler"]], ["Gordon Gray", 75], ["William Roper", 75, ["Bill Roper"]],
      ["William Carmichael", 85], ["Junius Gonzales", 85],
    ], ["Harris Purks", 95, ["J. Harris Purks"]]),
  },
  {
    category: "sports",
    question: "Name a year UNC field hockey won the national championship",
    daily: ["2026-12-04", 3],
    answers: years(
      [[2023, 15], [2022, 20], [2020, 30], [2019, 30], [2018, 35], [2009, 55], [2007, 60], [1997, 75],
       [1996, 75], [1995, 80]],
      [1989, 92],
    ),
  },
  // ---------- Dec 5 (showcase) ----------
  {
    category: "sports",
    question: "Name a varsity sport at UNC",
    daily: ["2026-12-05", 1],
    answers: [
      { text: "Basketball", rarity: 5 },
      { text: "Football", rarity: 5 },
      { text: "Soccer", rarity: 10 },
      { text: "Baseball", rarity: 10 },
      { text: "Lacrosse", aliases: ["Lax"], rarity: 15 },
      { text: "Tennis", rarity: 20 },
      { text: "Field Hockey", rarity: 25 },
      { text: "Swimming and Diving", aliases: ["Swimming", "Diving", "Swim", "Swim and Dive"], rarity: 25 },
      { text: "Track and Field", aliases: ["Track", "Track & Field"], rarity: 25 },
      { text: "Volleyball", rarity: 30 },
      { text: "Softball", rarity: 30 },
      { text: "Golf", rarity: 35 },
      { text: "Wrestling", rarity: 40 },
      { text: "Cross Country", aliases: ["XC"], rarity: 45 },
      { text: "Gymnastics", rarity: 45 },
      { text: "Rowing", aliases: ["Crew"], rarity: 60 },
      { text: "Fencing", rarity: 92, golden: true },
    ],
  },
  {
    category: "history",
    question: "Name a county in North Carolina",
    daily: ["2026-12-05", 2],
    answers: NC_COUNTIES.map((county) => ({
      text: county,
      aliases: [`${county} County`],
      rarity: county === "Tyrrell" ? 95 : COMMON_COUNTIES[county] ?? 70,
      golden: county === "Tyrrell",
    })),
  },
  // ---------- Unlimited only ----------
  {
    category: "sports",
    question: "Name a year UNC men's lacrosse won the national championship",
    answers: years([[2016, 30], [1991, 60], [1986, 75], [1982, 80]], [1981, 92]),
  },
];

async function main() {
  const reset = process.argv.includes("--reset");

  // Check the seed itself before touching the database.
  const slots = new Set<string>();
  for (const p of prompts) {
    const golden = p.answers.filter((a) => a.golden);
    if (golden.length !== 1 || golden[0].rarity < 90) {
      throw new Error(`"${p.question}" needs exactly one Golden Ram with rarity 90+`);
    }
    // Every answer and alias must match its own answer, not another one.
    const withIds = p.answers.map((a, id) => ({ ...a, id, aliases: a.aliases ?? [] }));
    for (const a of withIds) {
      for (const text of [a.text, ...a.aliases]) {
        const hit = matchAnswer(text, withIds);
        if (hit?.id !== a.id) {
          throw new Error(`"${p.question}": "${text}" matches ${hit ? `"${hit.text}"` : "nothing"}, not "${a.text}"`);
        }
      }
    }
    if (p.daily) {
      const key = p.daily.join("#");
      if (slots.has(key)) throw new Error(`Two prompts use daily slot ${key}`);
      slots.add(key);
    }
  }

  if (process.argv.includes("--check")) {
    console.log(`Seed OK: ${prompts.length} prompts, ${slots.size} daily slots.`);
    return client.end();
  }

  if (reset) {
    await db.delete(answersTable);
    await db.delete(promptsTable);
    await db.delete(categoriesTable);
  }

  await db.insert(categoriesTable).values(categories).onConflictDoNothing();
  const categoryId = Object.fromEntries(
    (await db.query.categoriesTable.findMany()).map((c) => [c.slug, c.id]),
  );
  const existing = new Map(
    (await db.query.promptsTable.findMany()).map((p) => [p.question, p]),
  );

  // Free the slots of prompts that move, so the moves can't collide.
  for (const p of prompts) {
    const row = existing.get(p.question);
    const [date, position] = p.daily ?? [null, null];
    if (row && (row.dailyDate !== date || row.dailyPosition !== position)) {
      await db
        .update(promptsTable)
        .set({ dailyDate: null, dailyPosition: null })
        .where(eq(promptsTable.id, row.id));
    }
  }

  let added = 0;
  for (const p of prompts) {
    const [dailyDate, dailyPosition] = p.daily ?? [null, null];
    const slot = dailyDate ? `daily ${dailyDate} #${dailyPosition}` : "Unlimited";
    const row = existing.get(p.question);
    if (row) {
      await db
        .update(promptsTable)
        .set({ dailyDate, dailyPosition })
        .where(eq(promptsTable.id, row.id));
      console.log(`Kept   "${p.question}" (${slot})`);
      continue;
    }
    const [prompt] = await db
      .insert(promptsTable)
      .values({ categoryId: categoryId[p.category], question: p.question, dailyDate, dailyPosition })
      .returning();
    await db.insert(answersTable).values(
      p.answers.map((a) => ({
        promptId: prompt.id,
        text: a.text,
        aliases: a.aliases ?? [],
        baseRarity: a.rarity,
        isGolden: a.golden ?? false,
      })),
    );
    added++;
    console.log(`Added  "${p.question}" (${p.answers.length} answers, ${slot})`);
  }
  console.log(`${added} prompts added, ${prompts.length - added} already there.`);
  await client.end();
}

main().catch(async (err) => {
  console.error(err);
  await client.end();
  process.exit(1);
});
