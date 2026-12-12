/**
 * The First Term competency lists the LLC Report offers as a checklist
 * (project owner, 2026-12-12, from "Term 1 Competencies - ENG and FIL").
 *
 * Filipino in Grades 1 to 3 uses the Grade 1 Language and Reading and Literacy
 * lists; English in Grades 2 and 3 uses each grade's own list. Second and Third
 * Term have no list yet, so the form stays typed there. Pure data, no imports:
 * the client form and the server read the same lists.
 */

/** One competency. `parts` are the sub-skills it names, shown under it. */
export type LlcCompetency = { text: string; parts?: readonly string[] };
export type LlcCompetencyGroup = { heading: string; items: readonly LlcCompetency[] };

/** What a ticked competency is saved as: the line, then its parts. */
export function competencyLabel(c: LlcCompetency): string {
  return c.parts?.length ? `${c.text}: ${c.parts.join("; ")}` : c.text;
}

/** A checklist row: `label` is what is saved, unique within its list. */
export type LlcChecklistItem = LlcCompetency & { label: string };
export type LlcChecklistGroup = { heading: string; items: readonly LlcChecklistItem[] };

/**
 * Gives every competency a saved label. A line that repeats in one list
 * (Grade 3 English asks "Identify problem and solution." of stories and of
 * informational texts) carries its group's last heading part, so the two
 * stay apart on the form and in the filed report.
 */
function toChecklist(groups: readonly LlcCompetencyGroup[]): LlcChecklistGroup[] {
  const seen = new Map<string, number>();
  for (const g of groups) for (const c of g.items) {
    const l = competencyLabel(c);
    seen.set(l, (seen.get(l) ?? 0) + 1);
  }
  return groups.map((g) => ({
    heading: g.heading,
    items: g.items.map((c) => {
      const l = competencyLabel(c);
      const context = g.heading.split(": ").pop();
      return { ...c, label: (seen.get(l) ?? 0) > 1 ? `${l} (${context})` : l };
    }),
  }));
}

const FILIPINO_G1_G3_FIRST: readonly LlcCompetencyGroup[] = [
  {
    heading: "Language: Language for Interacting with Others",
    items: [
      { text: "Talk about one's personal experiences (oneself)." },
      {
        text: "Participate in classroom interactions using verbal and non-verbal responses",
        parts: [
          "Respond to teacher's instructions",
          "Ask and respond to questions",
        ],
      },
      { text: "Share confidently thoughts, preferences, needs, feelings, and ideas with peers, teachers, and other adults." },
      {
        text: "Interact purposely and participate in conversations and discussions",
        parts: [
          "Make requests",
          "Offer information",
          "Communicate needs",
          "Clarify information",
          "Seek help",
          "Take turns in conversations and discussions",
        ],
      },
    ],
  },
  {
    heading: "Language: Language for Developing and Expressing Ideas",
    items: [
      { text: "Express ideas using a variety of symbols (drawings, emojis, scribbles)." },
      { text: "Use high-frequency and content-specific words related to oneself." },
      {
        text: "Use words to represent ideas and events",
        parts: [
          "Naming words for people, animals, objects, and locations",
          "Action words",
          "Describing words",
        ],
      },
      {
        text: "Use language to express connections between ideas",
        parts: [
          "Compare and contrast",
          "Cause and effect",
          "Use time words to relate ideas",
        ],
      },
      { text: "Participate in and contribute to group oral language activities (e.g., singing, chanting, sabayang bigkas)." },
      { text: "Use own words in retelling information from texts." },
    ],
  },
  {
    heading: "Language: Appreciating Languages",
    items: [
      { text: "Notice features (sounds, intonation, signs) of their first language and other languages in familiar contexts." },
      {
        text: "Use common and socially acceptable expressions",
        parts: [
          "Greetings",
          "Leavetaking",
          "Familiar terms of address",
        ],
      },
      { text: "Recognize how changes in intonation, volume, pitch, and body language affect meaning." },
      { text: "Recognize how language reflects cultural practices and norms." },
      { text: "Share the languages spoken at home and words or phrases used in their language." },
    ],
  },
  {
    heading: "Language: Interacting with Texts",
    items: [
      { text: "Engage with and respond to a range of texts." },
      { text: "View or listen to spoken texts." },
      { text: "Identify various purposes for viewing and listening to texts." },
      { text: "Discuss what is interesting or entertaining in a text." },
      { text: "Express personal preferences." },
      { text: "View and listen to a range of texts for enjoyment and interest." },
      { text: "Give reasons for choosing books or texts for enjoyment and interest." },
    ],
  },
  {
    heading: "Language: Creating Texts",
    items: [
      {
        text: "Record and report ideas and events using learned vocabulary",
        parts: [
          "Note and report main points",
          "Sequence up to three key events",
          "Relate ideas or events to personal experience",
        ],
      },
      {
        text: "Draw and discuss information or ideas from texts",
        parts: [
          "Identify main characters and events",
          "Infer characters' feelings and traits",
          "Predict possible endings",
        ],
      },
      { text: "Retell information from texts using own words." },
    ],
  },
  {
    heading: "Reading and Literacy: Phonological Awareness",
    items: [
      { text: "Chant rhymes and poems." },
      { text: "Identify rhyming words in nursery rhymes, poems, and chants." },
      { text: "Say two or three words that rhyme." },
      { text: "Segment two- or three-syllable words into their syllabic parts." },
      { text: "Identify initial sounds (vowels, consonants, and semi-vowels)." },
      { text: "Isolate sounds (beginning and/or ending sounds) in words." },
    ],
  },
  {
    heading: "Reading and Literacy: Phonics and Word Study",
    items: [
      { text: "Produce the sound of letters in L1." },
      { text: "Identify letters in L1." },
      { text: "Isolate consonant and vowel sounds in words." },
      { text: "Substitute individual sounds in simple words to make new words." },
      { text: "Sound out words accurately and correctly." },
    ],
  },
  {
    heading: "Reading and Literacy: Vocabulary and Word Knowledge",
    items: [
      { text: "Use vocabulary referring to self, family, school, community, and environment." },
      {
        text: "Identify naming words that label",
        parts: [
          "Persons",
          "Places",
          "Things",
          "Animals",
          "Actions",
          "Situations",
          "Ideas",
          "Emotions",
        ],
      },
      {
        text: "Identify describing words that describe",
        parts: [
          "Persons",
          "Places",
          "Things",
          "Animals",
          "Actions",
          "Situations",
          "Ideas",
          "Emotions",
        ],
      },
      { text: "Read high-frequency words accurately for meaning." },
      { text: "Read content-specific words in Math, Makabansa, and GMRC accurately for meaning." },
      { text: "Write words legibly and correctly." },
    ],
  },
  {
    heading: "Reading and Literacy: Comprehending and Analyzing Texts",
    items: [
      {
        text: "Comprehend informational texts by",
        parts: [
          "Noting significant details",
          "Identifying problem and solution",
        ],
      },
      {
        text: "Comprehend stories by",
        parts: [
          "Noting details (characters, setting, and events)",
          "Sequencing events",
          "Inferring characters' feelings and traits",
          "Predicting possible endings",
          "Relating story events to personal experiences",
        ],
      },
    ],
  },
  {
    heading: "Reading and Literacy: Book and Print Knowledge",
    items: [
      { text: "Recognize environmental print and symbols." },
      {
        text: "Recognize proper eye movement skills in reading",
        parts: [
          "Left to right",
          "Top to bottom",
          "Return sweep",
        ],
      },
      { text: "Recognize the parts of a book (cover page, title page, and other basic parts)." },
    ],
  },
  {
    heading: "Reading and Literacy: Creating and Composing Texts",
    items: [
      { text: "Narrate personal experiences about oneself." },
      { text: "Respond creatively to texts such as myths, legends, fables, and narrative poems." },
      { text: "Express ideas about oneself." },
      { text: "Retell myths, legends, fables, and narrative poems using one's own words." },
    ],
  },
];

const ENGLISH_G2_FIRST: readonly LlcCompetencyGroup[] = [
  {
    heading: "Phonological Awareness",
    items: [
      { text: "Recognize rhymes in chants, poems, and stories heard." },
      { text: "Segment onset and rime." },
    ],
  },
  {
    heading: "Phonics and Word Study",
    items: [
      { text: "Identify Grade 2 level-appropriate sight words." },
      { text: "Identify alphabet letter names." },
      { text: "Read words accurately and automatically according to word patterns (initial, final, medial), particularly CVC words." },
      { text: "Read words correctly for meaning based on word patterns." },
    ],
  },
  {
    heading: "Vocabulary and Word Knowledge",
    items: [
      { text: "Identify high-frequency words accurately." },
      { text: "Use vocabulary referring to oneself and family." },
      { text: "Use vocabulary for content-specific topics." },
      { text: "Use content-specific words in Mathematics (basic symbols and terminologies)." },
      {
        text: "Identify words with different functions",
        parts: [
          "Naming words (nouns)",
          "Common and proper nouns",
          "Gender nouns",
          "Action words (verbs)",
          "Describing words (adjectives)",
          "Personal pronouns",
        ],
      },
      { text: "Write words legibly and correctly." },
    ],
  },
  {
    heading: "Grammar Awareness and Grammatical Structures",
    items: [
      { text: "Identify sentences and non-sentences." },
      { text: "Use simple sentences to express ideas about oneself and family." },
      { text: "Use simple sentences with proper intonation (pitch, juncture, and rhythm)." },
      {
        text: "Sequence words to represent meaning in simple sentences",
        parts: [
          "Telling sentences",
          "Asking sentences",
        ],
      },
      {
        text: "Identify the parts of simple sentences",
        parts: [
          "Who/What",
          "What they are doing",
          "Where/How",
        ],
      },
      { text: "Use correct capitalization and punctuation for simple sentences." },
    ],
  },
  {
    heading: "Comprehending and Analyzing Texts",
    items: [
      { text: "Read grade-level sentences with appropriate speed, accuracy, and expression." },
      {
        text: "Comprehend stories by",
        parts: [
          "Identifying characters, setting, and events",
          "Sequencing events",
          "Identifying problem and solution",
        ],
      },
      {
        text: "Comprehend informational texts by",
        parts: [
          "Noting important details",
          "Identifying text types (time order and procedural)",
        ],
      },
    ],
  },
  {
    heading: "Creating and Composing Texts",
    items: [
      { text: "Use common expressions and polite greetings appropriate to a situation." },
      { text: "Express ideas about one's experiences." },
      { text: "Compose texts reacting to characters, settings, or events." },
      {
        text: "Express ideas using",
        parts: [
          "Time-order texts",
          "Procedural texts",
        ],
      },
    ],
  },
];

const ENGLISH_G3_FIRST: readonly LlcCompetencyGroup[] = [
  {
    heading: "Phonics and Word Study",
    items: [
      { text: "Identify Grade 3 level-appropriate sight words." },
      {
        text: "Read words accurately and automatically according to word patterns",
        parts: [
          "CVCC words",
          "CCVC words (clusters and diphthongs)",
          "VCV words",
          "VCCV words",
        ],
      },
      { text: "Read words correctly for meaning based on word patterns." },
      { text: "Write words legibly and correctly based on word patterns." },
    ],
  },
  {
    heading: "Vocabulary and Word Knowledge",
    items: [
      { text: "Identify high-frequency words accurately." },
      { text: "Use vocabulary referring to regional themes." },
      { text: "Use content-specific words in Mathematics and Science." },
      {
        text: "Identify words with different functions",
        parts: [
          "Verbs",
          "Personal pronouns",
          "Demonstrative pronouns",
          "Interrogative pronouns",
          "Possessive pronouns",
          "Adjectives",
        ],
      },
      { text: "Identify synonyms and antonyms." },
      { text: "Identify roots of high-frequency words (nouns, verbs, and adjectives)." },
    ],
  },
  {
    heading: "Grammar Awareness and Grammatical Structures",
    items: [
      { text: "Identify sentences and non-sentences." },
      { text: "Use simple sentences to express ideas about regional themes." },
      { text: "Use simple sentences with proper intonation, pitch, juncture, and rhythm." },
      {
        text: "Sequence words to represent meaning in",
        parts: [
          "Telling sentences (declarative)",
          "Asking sentences (interrogative)",
          "Commanding and requesting sentences (imperative)",
          "Exclamatory sentences",
        ],
      },
      {
        text: "Identify the parts of simple sentences",
        parts: [
          "Who/What",
          "What they are doing",
          "When",
          "Where",
          "How",
        ],
      },
      { text: "Use correct capitalization and punctuation for simple and compound sentences." },
      {
        text: "Identify in a compound sentence",
        parts: [
          "Independent clauses",
          "Coordinating conjunctions",
          "Doers and actions in each clause",
        ],
      },
      {
        text: "Identify discourse markers for",
        parts: [
          "Time-order and procedural texts",
          "Description texts",
          "Explanation texts",
        ],
      },
      { text: "Read grade-level sentences with appropriate speed, accuracy, and expression." },
    ],
  },
  {
    heading: "Comprehending and Analyzing Texts: Stories",
    items: [
      { text: "Note important story elements (characters, setting, events)." },
      { text: "Sequence at least 4–5 events." },
      { text: "Identify problem and solution." },
      { text: "Infer characters' feelings and traits." },
      { text: "Relate story events to personal experiences." },
      { text: "Identify cause-and-effect relationships." },
      { text: "Predict possible endings." },
      { text: "Give summaries." },
      { text: "Retell myths, legends, fables, and narrative poems using own words." },
    ],
  },
  {
    heading: "Comprehending and Analyzing Texts: Informational Texts",
    items: [
      { text: "Note significant details." },
      { text: "Identify problem and solution." },
      {
        text: "Identify text types",
        parts: [
          "Time order and procedural",
          "Description",
          "Explanation",
        ],
      },
      { text: "Draw conclusions." },
    ],
  },
  {
    heading: "Creating and Composing Texts",
    items: [
      { text: "Use common expressions and polite greetings appropriately." },
      { text: "Express ideas about experiences related to regional themes and content-specific topics." },
      { text: "Use basic sight words, high-frequency words, and content-specific words." },
      {
        text: "Compose texts reacting to",
        parts: [
          "Characters",
          "Settings",
          "Events",
          "Topics",
        ],
      },
      { text: "Make summaries of narrative texts." },
      {
        text: "Express ideas using",
        parts: [
          "Time-order and procedural texts",
          "Description texts",
          "Explanation texts",
        ],
      },
    ],
  },
];

const FIRST_TERM: Record<string, Partial<Record<string, readonly LlcCompetencyGroup[]>>> = {
  filipino: { G1: FILIPINO_G1_G3_FIRST, G2: FILIPINO_G1_G3_FIRST, G3: FILIPINO_G1_G3_FIRST },
  english: { G2: ENGLISH_G2_FIRST, G3: ENGLISH_G3_FIRST },
};

/** The checklist for one subject, grade and term, or null to keep the form typed. */
export function llcCompetencyList(
  subjectName: string,
  gradeType: string,
  term: string
): readonly LlcChecklistGroup[] | null {
  if (term !== "FIRST") return null;
  const groups = FIRST_TERM[subjectName.trim().toLowerCase()]?.[gradeType];
  return groups ? toChecklist(groups) : null;
}
