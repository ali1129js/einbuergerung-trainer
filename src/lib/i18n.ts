import { z } from "zod";
import type { KV } from "./storage";

export const LOCALE_KEY = "einb-trainer.locale.v1";
export const LocaleSchema = z.enum(["en", "de"]);
export type Locale = z.infer<typeof LocaleSchema>;
export const LOCALES: readonly Locale[] = ["en", "de"];

export interface UIStrings {
  language: string;
  localeEn: string;
  localeDe: string;
  documentTitle: string;
  metaDescription: string;
  brandTitle: string;
  brandSub: string;
  testDateTitle: string;
  daysToGo: string;
  daysToGoOne: string;
  navMain: string;
  navHome: string;
  navPractice: string;
  navMock: string;
  navWeak: string;
  navProgress: string;
  theme: string;
  themeFollowingDevice: string;
  changeTheme: string;
  animatedBackground: string;
  animatedBackgroundReduced: string;
  loadError: string;
  loadErrorKept: string;
  footer: string;
  pageNotFound: string;
  homeEyebrow: string;
  homeTitle: string;
  homeIntro: string;
  kpiSeen: string;
  kpiLearned: string;
  kpiWeak: string;
  homePracticeEyebrow: string;
  homePracticeTitle: string;
  homePracticeText: string;
  homeExamEyebrow: string;
  homeExamTitle: string;
  homeExamText: string;
  homeWeakEyebrow: string;
  homeWeakTitle: string;
  homeWeakText: string;
  homeProgressEyebrow: string;
  homeProgressTitle: string;
  homeProgressText: string;
  homeMockRunning: string;
  homeMockContinue: string;
  homeMockExpired: string;
  homeMockShowResult: string;
  homeDueTitle: string;
  homeDueCountOne: string;
  homeDueCountMany: string;
  homeDueStart: string;
  homeDueNone: string;
  homeDueNext: string;
  homeDueNoSchedule: string;
  reviewEyebrow: string;
  reviewTitle: string;
  reviewIntro: string;
  reviewSizeLabel: string;
  reviewSizeOption: string;
  reviewIncludeNew: string;
  reviewStart: string;
  navPlan: string;
  homePlanTitle: string;
  homePlanMinutesQuestions: string;
  homePlanNoStudyToday: string;
  homePlanStart: string;
  homePlanEdit: string;
  homePlanSetup: string;
  homePlanSetupHint: string;
  planEyebrow: string;
  planTitle: string;
  planIntro: string;
  planExamDateLabel: string;
  planExamDateHint: string;
  planExamDateClear: string;
  planExamDateInvalid: string;
  planExamDatePast: string;
  planMinutesHeading: string;
  planMinutesUnit: string;
  planPatternHeading: string;
  planPatternHint: string;
  planPatternAddDay: string;
  planPatternRemoveDay: string;
  planPatternApply: string;
  planPatternReset: string;
  planDaysHeading: string;
  planDaysHint: string;
  planScheduleHeading: string;
  planHorizonExam: string;
  planHorizonDefault: string;
  planInsufficientTitle: string;
  planInsufficientBody: string;
  planAllCovered: string;
  planColDate: string;
  planColShift: string;
  planColMinutes: string;
  planColReviews: string;
  planColNew: string;
  planColTotal: string;
  planBadgeReviewOnly: string;
  planBadgeOverride: string;
  planDayEarly: string;
  planDayLate: string;
  planDayNight: string;
  planDayFree: string;
  planDayNone: string;
  planSavedNote: string;
  revisionPrint: string;
  revisionTitle: string;
  revisionIntro: string;
  revisionBack: string;
  revisionSource: string;
  revisionWeak: string;
  revisionMock: string;
  revisionTopic: string;
  revisionTopicLabel: string;
  revisionLimit: string;
  revisionAll: string;
  revisionInclude: string;
  revisionIncludeArabic: string;
  revisionLand: string;
  revisionDisclaimer: string;
  revisionCount: string;
  revisionEmpty: string;
  revisionAnswers: string;
  revisionOld: string;
  revisionArabicLabel: string;
  calendarHeading: string;
  calendarIntro: string;
  calendarTime: string;
  calendarIncludeExam: string;
  calendarExport: string;
  calendarInfo: string;
  calendarRemoved: string;
  calendarEmpty: string;
  calendarInvalid: string;
  calendarDst: string;
  calendarCount: string;
  calendarDownloaded: string;
  calendarFailed: string;
  calendarNotSaved: string;
  calendarStudyTitle: string;
  calendarReviewTitle: string;
  calendarExamTitle: string;
  calendarDescription: string;
  calendarOpenTrainer: string;
  planMissedNotice: string;
  planMissedNoticeOne: string;
  planTodayTypeLabel: string;
  planPausedUntil: string;
  planPauseLabel: string;
  planPauseButton: string;
  planResumeButton: string;
  planPauseInvalid: string;
  planDeleteButton: string;
  planDeleteConfirm: string;
  planDeleteYes: string;
  planDeleteCancel: string;
  planDeleted: string;
  planNoFailureNote: string;
  reviewEmpty: string;
  reviewDoneTitle: string;
  reviewDoneScore: string;
  reviewRemainingOne: string;
  reviewRemainingMany: string;
  reviewRemainingNone: string;
  reviewNextDue: string;
  reviewAnother: string;
  reviewBackHome: string;
  reviewFinish: string;
  practiceEyebrow: string;
  practiceTitle: string;
  practiceIntro: string;
  practiceSetAll: string;
  practiceSetBrandenburg: string;
  practiceSetImages: string;
  practiceStats: string;
  practiceStatsWeak: string;
  unknownSet: string;
  setFinished: string;
  setScore: string;
  backToTopics: string;
  practiceProgress: string;
  practiceResume: string;
  practiceEnd: string;
  practiceConflictTitle: string;
  practiceConflictText: string;
  practiceReplace: string;
  practiceSaveFailed: string;
  back: string;
  skip: string;
  next: string;
  topicBarLabel: string;
  mockEyebrow: string;
  mockTitle: string;
  mockIntro: string;
  startMock: string;
  timeLeft: string;
  mockAnswered: string;
  questionOf: string;
  questionN: string;
  questionNAnswered: string;
  allQuestionsFinishEarly: string;
  markForReview: string;
  markedCount: string;
  markedSuffix: string;
  nextMarkedQuestion: string;
  finishTest: string;
  finishTestNow: string;
  finishConfirm: string;
  result: string;
  passed: string;
  notPassed: string;
  resultMeta: string;
  mockCopyResult: string;
  mockCopiedResult: string;
  mockCopyResultFailed: string;
  newMock: string;
  markedQuestions: string;
  markedCorrect: string;
  markedWrong: string;
  markedUnanswered: string;
  reviewMistakes: string;
  practiceReviewMistakes: string;
  noMistakes: string;
  weakEyebrow: string;
  weakTitle: string;
  weakIntro: string;
  weakEmpty: string;
  practiseWeak: string;
  colQuestion: string;
  colWrong: string;
  colStreak: string;
  weakCleared: string;
  weakNone: string;
  weakClearedText: string;
  weakNothing: string;
  inARow: string;
  backPlain: string;
  weakBackLink: string;
  weakSessionProgress: string;
  progressEyebrow: string;
  progressTitle: string;
  progressLegend: string;
  progressLegendMid: string;
  overall: string;
  overallLearned: string;
  progressStats: string;
  progressAccuracy: string;
  appearance: string;
  backupTitle: string;
  backupIntro: string;
  backupExport: string;
  backupExportCsv: string;
  progressPrint: string;
  progressCopyMarkdown: string;
  progressCopiedMarkdown: string;
  progressCopyFailed: string;
  progressDownloadMarkdown: string;
  progressDownloadedMarkdown: string;
  progressPractiseTopic: string;
  progressPractiseTopicAria: string;
  backupCsvExported: string;
  backupImport: string;
  backupConfirm: string;
  backupImported: string;
  backupExported: string;
  backupInvalid: string;
  resetProgress: string;
  resetConfirm: string;
  pictureAlt: string;
  yourAnswer: string;
  correctFlag: string;
  correctFeedback: string;
  notQuite: string;
  notAnswered: string;
  explanation: string;
  why: string;
  trap: string;
  trick: string;
  enlargePicture: string;
  enlargedPicture: string;
  closePicture: string;
  brandenburgBadge: string;
  numberBadge: string;
  keyboardHint: string;
  shortcutsButton: string;
  shortcutsTitle: string;
  shortcutsClose: string;
  shortcutAnswer: string;
  shortcutNext: string;
  shortcutHelp: string;
  shortcutClose: string;
  copyQuestion: string;
  copyQuestionDone: string;
  copyQuestionFailed: string;
  weakDownloadMarkdown: string;
  weakDownloadedMarkdown: string;
  weakCopyMarkdown: string;
  weakCopiedShort: string;
  weakCopiedMarkdown: string;
  weakCopyMarkdownFailed: string;
  weakSearchLabel: string;
  weakSearchPlaceholder: string;
  weakSortLabel: string;
  weakSortDefault: string;
  weakSortMisses: string;
  weakSortNumber: string;
  weakShown: string;
  weakNoMatch: string;
  weakTopicLabel: string;
  weakTopicAll: string;
  weakClearFilters: string;
  weakOpenQuestion: string;
}

export const STRINGS: Record<Locale, UIStrings> = {
  en: {
    language: "Language",
    localeEn: "EN",
    localeDe: "DE",
    documentTitle: "Einbürgerungstest Trainer",
    metaDescription:
      "Study app for the German Einbürgerungstest (Leben in Deutschland), Brandenburg.",
    brandTitle: "Einbürgerungstest Trainer",
    brandSub: "Leben in Deutschland · Brandenburg",
    testDateTitle: "Test date: 8 Dec 2026",
    daysToGo: "{days} days to go",
    daysToGoOne: "1 day to go",
    navMain: "Main navigation",
    navHome: "Home",
    navPractice: "Practice",
    navMock: "Mock test",
    navWeak: "Weak spots",
    navProgress: "Progress",
    theme: "Theme",
    themeFollowingDevice: "Theme (following your device)",
    changeTheme: "Change theme",
    animatedBackground: "Animated background",
    animatedBackgroundReduced: "Animated background (reduced motion is on)",
    loadError: "Saved progress could not be read.",
    loadErrorKept:
      "It was kept unchanged under {key}. Starting with empty progress.",
    footer:
      "Questions: BAMF Gesamtfragenkatalog. Explanations are study help, not official.",
    pageNotFound: "Page not found.",
    homeEyebrow: "Test on 8 Dec 2026 · Brandenburg",
    homeTitle: "Pass the Einbürgerungstest",
    homeIntro:
      "All 310 official questions (300 general + 10 Brandenburg). In the real test you get {total} questions in 60 minutes and need {pass} right.",
    kpiSeen: "Seen",
    kpiLearned: "Learned",
    kpiWeak: "Weak",
    homePracticeEyebrow: "Practice",
    homePracticeTitle: "By topic",
    homePracticeText: "Instant feedback with the correct answer.",
    homeExamEyebrow: "Exam mode",
    homeExamTitle: "Mock test",
    homeExamText: "33 questions, 60 minutes, pass mark 17.",
    homeWeakEyebrow: "Repeat",
    homeWeakTitle: "Weak spots",
    homeWeakText:
      "Questions you got wrong, until you get them right twice in a row.",
    homeProgressEyebrow: "Overview",
    homeProgressTitle: "Progress",
    homeProgressText: "See how far you are in each topic.",
    homeMockRunning:
      "A mock test is running: {answered} of {total} answered, {time} left.",
    homeMockContinue: "Continue mock test",
    homeMockExpired: "Time is up for your mock test.",
    homeMockShowResult: "Show result",
    homeDueTitle: "Due today",
    homeDueCountOne: "1 question due for review.",
    homeDueCountMany: "{count} questions due for review.",
    homeDueStart: "Start review",
    homeDueNone: "Nothing is due today.",
    homeDueNext: "Next review due: {date}.",
    homeDueNoSchedule:
      "Answer questions in Practice to start your review schedule.",
    reviewEyebrow: "Daily review",
    reviewTitle: "Due today",
    reviewIntro:
      "Most overdue questions come first, with previously wrong ones first on the same day.",
    reviewSizeLabel: "Questions per session",
    reviewSizeOption: "{n} questions",
    reviewIncludeNew:
      "Add unseen questions if fewer than the chosen number are due",
    reviewStart: "Start review ({count})",
    navPlan: "Study plan",
    homePlanTitle: "Today's study plan",
    homePlanMinutesQuestions:
      "{minutes} min planned · {questions} questions ({reviews} review, {newCount} new)",
    homePlanNoStudyToday: "No study planned for today.",
    homePlanStart: "Start today's session",
    homePlanEdit: "Edit plan",
    homePlanSetup: "Set up study plan",
    homePlanSetupHint:
      "Plan around early, late and night shifts with an optional exam date.",
    planEyebrow: "Shift-friendly plan",
    planTitle: "Study plan",
    planIntro:
      "Mark each of the next 28 days by shift type. Your plan stays in this browser and is included in backups.",
    planExamDateLabel: "Exam date (optional)",
    planExamDateHint:
      "Leave empty to plan the next 14 days. The last study day before the exam is kept for review.",
    planExamDateClear: "Clear date",
    planExamDateInvalid: "Please enter a valid calendar date (YYYY-MM-DD).",
    planExamDatePast: "The exam date must be after today.",
    planMinutesHeading: "Minutes per day type",
    planMinutesUnit: "min",
    planPatternHeading: "Repeating shift pattern",
    planPatternHint:
      "Build your shift cycle and fill the next 28 days. You can still override individual days below.",
    planPatternAddDay: "Add day to pattern",
    planPatternRemoveDay: "Remove last day",
    planPatternApply: "Fill 28 days from pattern",
    planPatternReset: "Reset defaults",
    planDaysHeading: "Next 28 days (override individual days)",
    planDaysHint: "Changes apply immediately to your schedule.",
    planScheduleHeading: "Planned sessions",
    planHorizonExam: "Planning until {date} (last study day kept for review).",
    planHorizonDefault: "No exam date set. Planning the next {days} days.",
    planInsufficientTitle: "Not enough study time for all unseen questions",
    planInsufficientBody:
      "{remaining} unseen questions would remain uncovered. Adding about {extra} min per study day would cover them, or you can keep this lighter pace.",
    planAllCovered:
      "All {total} unseen questions fit within your planned study days.",
    planColDate: "Date",
    planColShift: "Day type",
    planColMinutes: "Minutes",
    planColReviews: "Reviews",
    planColNew: "New",
    planColTotal: "Total",
    planBadgeReviewOnly: "Final review",
    planBadgeOverride: "Custom",
    planDayEarly: "Early shift",
    planDayLate: "Late shift",
    planDayNight: "Night shift",
    planDayFree: "Free day",
    planDayNone: "No study",
    planSavedNote: "Saved in this browser only.",
    revisionPrint: "Print revision sheet",
    revisionTitle: "Personal revision sheet",
    revisionIntro: "Choose questions for a printable sheet. The answers are in a separate section at the end.",
    revisionBack: "Back to progress",
    revisionSource: "Questions",
    revisionWeak: "Weak questions",
    revisionMock: "Missed in the last three mock tests",
    revisionTopic: "One topic",
    revisionTopicLabel: "Topic",
    revisionLimit: "Maximum number of questions",
    revisionAll: "All",
    revisionInclude: "Include explanations",
    revisionIncludeArabic: "Include Arabic explanations",
    revisionLand: "State: {land}",
    revisionDisclaimer: "Explanations are learning aids and are not official BAMF content.",
    revisionCount: "{shown} of {matching} matching questions",
    revisionEmpty: "No questions match this selection. Choose another selection to print a revision sheet.",
    revisionAnswers: "Answers",
    revisionOld: "Older mock tests did not save which questions were missed. Only available details from the last three mock tests for this state are included.",
    revisionArabicLabel: "محتوى تعليمي غير رسمي · Lernhilfe, nicht offiziell · Learning aid, not official",
    calendarHeading: "Calendar",
    calendarIntro: "Choose a start time for each type of day. All times are Europe/Berlin.",
    calendarTime: "Start time",
    calendarIncludeExam: "Also add the exam as an all-day event",
    calendarExport: "Export to calendar",
    calendarInfo: "The .ics file is created in your browser; no calendar account is needed. Each date keeps the same event ID, so calendars that support updates replace earlier events when you import an updated plan. Some calendars may create duplicates.",
    calendarRemoved: "If a previously exported day is now a day without study, remove that event from your calendar if it remains there.",
    calendarEmpty: "There are no upcoming study days to export. Plan some study time or include the exam.",
    calendarInvalid: "Enter a valid start time for every type of day.",
    calendarDst: "If a start time does not exist when the clocks go forward, the event starts one hour later.",
    calendarCount: "Events in this export: {count}",
    calendarDownloaded: "Calendar file downloaded.",
    calendarFailed: "The calendar file could not be downloaded.",
    calendarNotSaved: "Your calendar settings could not be saved in this browser.",
    calendarStudyTitle: "Citizenship test: study session",
    calendarReviewTitle: "Citizenship test: final review",
    calendarExamTitle: "Citizenship test",
    calendarDescription: "{minutes} min; {shift}, {questions} planned questions.",
    calendarOpenTrainer: "Open the trainer",
    planMissedNotice:
      "Welcome back. {count} planned study days passed since your last visit. Your unfinished new questions are spread over the remaining days, and due reviews keep priority. Missed days are not counted as failures.",
    planMissedNoticeOne:
      "Welcome back. 1 planned study day passed since your last visit. Your unfinished new questions are spread over the remaining days, and due reviews keep priority. Missed days are not counted as failures.",
    planTodayTypeLabel: "Today is",
    planPausedUntil: "Your plan is paused until {date}.",
    planPauseLabel: "Pause the plan until",
    planPauseButton: "Pause plan",
    planResumeButton: "Resume plan now",
    planPauseInvalid: "Choose a date after today.",
    planDeleteButton: "Delete study plan",
    planDeleteConfirm:
      "Delete the study plan? Your question progress stays saved.",
    planDeleteYes: "Yes, delete plan",
    planDeleteCancel: "Cancel",
    planDeleted: "The study plan was deleted. Your question progress is kept.",
    planNoFailureNote:
      "Past days are never marked as failures, and there is no streak to lose.",
    reviewEmpty: "No questions are ready for this session.",
    reviewDoneTitle: "Review complete",
    reviewDoneScore: "{right} of {done} correct.",
    reviewRemainingOne: "1 question still due today.",
    reviewRemainingMany: "{count} questions still due today.",
    reviewRemainingNone: "All due questions for today are done.",
    reviewNextDue: "Next review due: {date}.",
    reviewAnother: "Start another review",
    reviewBackHome: "Back to home",
    reviewFinish: "Finish review",
    practiceEyebrow: "Practice",
    practiceTitle: "Choose a topic",
    practiceIntro:
      "Questions you haven't seen yet come first. You see the right answer straight away.",
    practiceSetAll: "All 310 questions",
    practiceSetBrandenburg: "Brandenburg (10 state questions)",
    practiceSetImages: "Picture questions",
    practiceStats: "{mastered} learned · {seen} seen",
    practiceStatsWeak: " · {weak} weak",
    unknownSet: "Unknown practice set.",
    setFinished: "Set finished 🎉",
    setScore: "{right} of {done} correct.",
    backToTopics: "Back to topics",
    practiceProgress: "{pos}/{total} · {right}/{done} correct",
    practiceResume: "Resume practice",
    practiceEnd: "End practice",
    practiceConflictTitle: "You have an unfinished practice session",
    practiceConflictText: "You have not finished {saved}. Resume that session, or replace it with a new session of {next}.",
    practiceReplace: "Replace with {next}",
    practiceSaveFailed: "This practice session could not be saved. You can continue practising, but the session cannot be resumed after you leave or reload.",
    back: "← Back",
    skip: "Skip →",
    next: "Next →",
    topicBarLabel: "{mastered} of {total} learned",
    mockEyebrow: "Mock test",
    mockTitle: "Like the real exam",
    mockIntro:
      "{total} questions: 30 random general questions + 3 Brandenburg questions. 60 minutes. You pass with {pass} correct answers. You only see the results at the end.",
    startMock: "Start mock test",
    timeLeft: "Time left",
    mockAnswered: "{answered}/{total} answered",
    questionOf: "Question {n} of {total}",
    questionN: "Question {n}",
    questionNAnswered: "Question {n}, answered",
    allQuestionsFinishEarly: "All questions · finish early",
    markForReview: "Mark for review",
    markedCount: "Marked: {n}",
    markedSuffix: ", marked",
    nextMarkedQuestion: "Next marked question",
    finishTest: "Finish test",
    finishTestNow: "Finish test now",
    finishConfirm: "{open} question(s) not answered yet. Finish anyway?",
    result: "Result",
    passed: "Passed ✓",
    notPassed: "Not passed yet",
    resultMeta: "Pass mark {pass} · time {time} · {answered} answered",
    mockCopyResult: "Copy result",
    mockCopiedResult: "Copied",
    mockCopyResultFailed: "Could not copy the result.",
    newMock: "New mock test",
    markedQuestions: "Marked questions ({n})",
    markedCorrect: "Correct",
    markedWrong: "Wrong",
    markedUnanswered: "Not answered",
    reviewMistakes: "Review of mistakes",
    practiceReviewMistakes: "Review mistakes",
    noMistakes: "No mistakes. Excellent!",
    weakEyebrow: "Weak spots",
    weakTitle: "Questions to repeat",
    weakIntro:
      "A question stays here until you answer it right {streak} times in a row.",
    weakEmpty:
      "No weak spots right now. Practise or take a mock test, and anything you get wrong shows up here.",
    practiseWeak: "Practise weak spots ({count})",
    colQuestion: "Question",
    colWrong: "Wrong",
    colStreak: "Streak",
    weakCleared: "All weak spots cleared 🎉",
    weakNone: "No weak spots",
    weakClearedText: "You answered all {total} questions right twice in a row.",
    weakNothing: "Nothing to repeat right now.",
    inARow: "In a row: {run}/{streak}",
    backPlain: "Back",
    weakBackLink: "← Weak spots",
    weakSessionProgress: "{cleared}/{total} cleared · {left} left",
    progressEyebrow: "Progress",
    progressTitle: "By topic",
    progressLegend: "{learned} = right 2× in a row · {seen} · {weak}",
    progressLegendMid: "= right 2× in a row ·",
    overall: "Overall",
    overallLearned: "{mastered}/{total} learned",
    progressStats: "{seen} seen · {weak} weak",
    progressAccuracy: "{seen} seen · {weak} weak · accuracy {accuracy}",
    appearance: "Appearance",
    backupTitle: "Backup & restore",
    backupIntro:
      "Export your progress and weak questions as JSON, or restore from a saved file.",
    backupExport: "Export JSON backup",
    backupExportCsv: "Export progress CSV",
    progressPrint: "Print",
    progressCopyMarkdown: "Copy as Markdown",
    progressCopiedMarkdown: "Progress copied as Markdown.",
    progressCopyFailed: "Could not copy progress summary.",
    progressDownloadMarkdown: "Download .md",
    progressDownloadedMarkdown: "Progress summary downloaded as Markdown.",
    progressPractiseTopic: "Practise this topic",
    progressPractiseTopicAria: "Practise this topic: {topic}",
    backupCsvExported: "Progress CSV downloaded.",
    backupImport: "Import JSON backup",
    backupConfirm:
      "Replace your current progress with {count} saved question(s) from this backup?",
    backupImported: "Backup restored ({count} saved questions).",
    backupExported: "Backup file downloaded.",
    backupInvalid:
      "Could not import backup: {reason}. Your saved progress was not changed.",
    resetProgress: "Reset progress",
    resetConfirm: "Delete all saved progress on this device?",
    pictureAlt: "Picture for question {id}",
    yourAnswer: "Your answer",
    correctFlag: "Correct",
    correctFeedback: "Correct!",
    notQuite: "Not quite. The correct answer is {key}.",
    notAnswered: "Not answered. The correct answer is {key}.",
    explanation: "Explanation",
    why: "Why",
    trap: "Trap",
    trick: "Trick",
    enlargePicture: "Enlarge picture: {alt}",
    enlargedPicture: "Enlarged picture",
    closePicture: "Close enlarged picture",
    brandenburgBadge: "Brandenburg {n}",
    numberBadge: "Nr. {n}",
    keyboardHint: "Keys 1-4 pick an answer, Enter goes next.",
    shortcutsButton: "Keyboard shortcuts (?)",
    shortcutsTitle: "Keyboard shortcuts",
    shortcutsClose: "Close",
    shortcutAnswer: "Pick answer A–D",
    shortcutNext: "Next question",
    shortcutHelp: "Open or close this dialog",
    shortcutClose: "Close dialog",
    copyQuestion: "Copy",
    copyQuestionDone: "Question copied.",
    copyQuestionFailed: "Could not copy the question.",
    weakDownloadMarkdown: "Download .md",
    weakDownloadedMarkdown: "Weak questions downloaded as Markdown.",
    weakCopyMarkdown: "Copy as Markdown",
    weakCopiedShort: "Copied",
    weakCopiedMarkdown: "Weak questions copied as Markdown.",
    weakCopyMarkdownFailed: "Could not copy the weak questions.",
    weakSearchLabel: "Search weak questions",
    weakSearchPlaceholder: "Number or word, e.g. G12 or Berlin",
    weakSortLabel: "Sort by",
    weakSortDefault: "Default order",
    weakSortMisses: "Most misses first",
    weakSortNumber: "Question number",
    weakShown: "{shown} of {total} shown",
    weakNoMatch: "No weak question matches your search.",
    weakTopicLabel: "Topic",
    weakTopicAll: "All topics",
    weakClearFilters: "Clear filters",
    weakOpenQuestion: "Open question {id}: {question}",
  },
  de: {
    language: "Sprache",
    localeEn: "EN",
    localeDe: "DE",
    documentTitle: "Einbürgerungstest-Trainer",
    metaDescription:
      "Lern-App für den Einbürgerungstest (Leben in Deutschland), Brandenburg.",
    brandTitle: "Einbürgerungstest-Trainer",
    brandSub: "Leben in Deutschland · Brandenburg",
    testDateTitle: "Prüfungstermin: 8. Dez. 2026",
    daysToGo: "noch {days} Tage",
    daysToGoOne: "noch 1 Tag",
    navMain: "Hauptnavigation",
    navHome: "Start",
    navPractice: "Üben",
    navMock: "Probetest",
    navWeak: "Schwachstellen",
    navProgress: "Fortschritt",
    theme: "Design",
    themeFollowingDevice: "Design (folgt dem Gerät)",
    changeTheme: "Design ändern",
    animatedBackground: "Animierter Hintergrund",
    animatedBackgroundReduced:
      "Animierter Hintergrund (reduzierte Bewegung ist an)",
    loadError: "Der gespeicherte Fortschritt konnte nicht gelesen werden.",
    loadErrorKept:
      "Er wurde unverändert unter {key} aufbewahrt. Es geht mit leerem Fortschritt weiter.",
    footer:
      "Fragen: BAMF-Gesamtfragenkatalog. Erklärungen sind Lernhilfe, nicht amtlich.",
    pageNotFound: "Seite nicht gefunden.",
    homeEyebrow: "Prüfung am 8. Dez. 2026 · Brandenburg",
    homeTitle: "Bestehe den Einbürgerungstest",
    homeIntro:
      "Alle 310 amtlichen Fragen (300 allgemein + 10 Brandenburg). In der echten Prüfung bekommst du {total} Fragen in 60 Minuten und brauchst {pass} richtige Antworten.",
    kpiSeen: "Gesehen",
    kpiLearned: "Gelernt",
    kpiWeak: "Schwach",
    homePracticeEyebrow: "Üben",
    homePracticeTitle: "Nach Thema",
    homePracticeText: "Sofortiges Feedback mit der richtigen Antwort.",
    homeExamEyebrow: "Prüfungsmodus",
    homeExamTitle: "Probetest",
    homeExamText: "33 Fragen, 60 Minuten, Bestehensgrenze 17.",
    homeWeakEyebrow: "Wiederholen",
    homeWeakTitle: "Schwachstellen",
    homeWeakText:
      "Fragen, die du falsch hattest, bis du sie zweimal hintereinander richtig beantwortest.",
    homeProgressEyebrow: "Überblick",
    homeProgressTitle: "Fortschritt",
    homeProgressText: "Sieh, wie weit du in jedem Thema bist.",
    homeMockRunning:
      "Ein Probentest läuft: {answered} von {total} beantwortet, noch {time}.",
    homeMockContinue: "Probentest fortsetzen",
    homeMockExpired: "Die Zeit für deinen Probentest ist abgelaufen.",
    homeMockShowResult: "Ergebnis anzeigen",
    homeDueTitle: "Heute fällig",
    homeDueCountOne: "1 Frage ist zur Wiederholung fällig.",
    homeDueCountMany: "{count} Fragen sind zur Wiederholung fällig.",
    homeDueStart: "Wiederholung starten",
    homeDueNone: "Heute ist nichts fällig.",
    homeDueNext: "Nächste Wiederholung fällig am {date}.",
    homeDueNoSchedule:
      "Beantworte Fragen im Übungsbereich, um deinen Wiederholungsplan zu starten.",
    reviewEyebrow: "Tägliche Wiederholung",
    reviewTitle: "Heute fällig",
    reviewIntro:
      "Die am längsten überfälligen Fragen kommen zuerst, am selben Tag zuvor falsche Fragen vor anderen.",
    reviewSizeLabel: "Fragen pro Durchgang",
    reviewSizeOption: "{n} Fragen",
    reviewIncludeNew: "Ungesehene Fragen hinzufügen, wenn weniger fällig sind",
    reviewStart: "Wiederholung starten ({count})",
    navPlan: "Lernplan",
    homePlanTitle: "Heutiger Lernplan",
    homePlanMinutesQuestions:
      "{minutes} Min. geplant · {questions} Fragen ({reviews} Wiederholung, {newCount} neu)",
    homePlanNoStudyToday: "Für heute ist kein Lernen eingeplant.",
    homePlanStart: "Heutige Einheit starten",
    homePlanEdit: "Plan bearbeiten",
    homePlanSetup: "Lernplan erstellen",
    homePlanSetupHint:
      "Plane rund um Früh-, Spät- und Nachtschichten mit optionalem Prüfungstermin.",
    planEyebrow: "Schichtfreundlicher Plan",
    planTitle: "Lernplan",
    planIntro:
      "Markiere jeden der nächsten 28 Tage nach Schichtart. Dein Plan bleibt nur in diesem Browser und wird in Sicherungen gespeichert.",
    planExamDateLabel: "Prüfungstermin (optional)",
    planExamDateHint:
      "Leer lassen für die nächsten 14 Tage. Der letzte Lerntag vor der Prüfung bleibt für Wiederholungen reserviert.",
    planExamDateClear: "Datum löschen",
    planExamDateInvalid:
      "Bitte gib ein gültiges Kalenderdatum ein (JJJJ-MM-TT).",
    planExamDatePast: "Der Prüfungstermin muss nach heute liegen.",
    planMinutesHeading: "Minuten pro Tagestyp",
    planMinutesUnit: "Min.",
    planPatternHeading: "Wiederkehrendes Schichtmuster",
    planPatternHint:
      "Stelle deinen Schichtrhythmus zusammen und fülle damit die nächsten 28 Tage. Einzelne Tage lassen sich unten überschreiben.",
    planPatternAddDay: "Tag zum Muster hinzufügen",
    planPatternRemoveDay: "Letzten Tag entfernen",
    planPatternApply: "28 Tage mit Muster füllen",
    planPatternReset: "Standardwerte laden",
    planDaysHeading: "Nächste 28 Tage (einzelne Tage anpassen)",
    planDaysHint: "Änderungen wirken sich sofort auf deinen Plan aus.",
    planScheduleHeading: "Geplante Lerneinheiten",
    planHorizonExam:
      "Planung bis {date} (letzter Lerntag bleibt für Wiederholungen).",
    planHorizonDefault:
      "Kein Prüfungstermin gesetzt. Planung für die nächsten {days} Tage.",
    planInsufficientTitle:
      "Die eingeplante Zeit reicht nicht für alle ungesehenen Fragen",
    planInsufficientBody:
      "{remaining} ungesehene Fragen würden offen bleiben. Etwa {extra} Min. zusätzlich pro Lerntag würden reichen, oder du bleibst bei diesem Tempo.",
    planAllCovered:
      "Alle {total} ungesehenen Fragen passen in deine geplanten Lerntage.",
    planColDate: "Datum",
    planColShift: "Tagestyp",
    planColMinutes: "Minuten",
    planColReviews: "Wiederh.",
    planColNew: "Neu",
    planColTotal: "Gesamt",
    planBadgeReviewOnly: "Abschluss-Wiederh.",
    planBadgeOverride: "Angepasst",
    planDayEarly: "Frühschicht",
    planDayLate: "Spätschicht",
    planDayNight: "Nachtschicht",
    planDayFree: "Freier Tag",
    planDayNone: "Kein Lernen",
    planSavedNote: "Wird nur in diesem Browser gespeichert.",
    revisionPrint: "Lernblatt drucken",
    revisionTitle: "Persönliches Lernblatt",
    revisionIntro: "Wählen Sie Fragen für ein druckbares Lernblatt. Die Lösungen stehen in einem eigenen Abschnitt am Ende.",
    revisionBack: "Zurück zum Fortschritt",
    revisionSource: "Fragen",
    revisionWeak: "Schwache Fragen",
    revisionMock: "Fehler in den letzten drei Probetests",
    revisionTopic: "Ein Thema",
    revisionTopicLabel: "Thema",
    revisionLimit: "Maximale Anzahl der Fragen",
    revisionAll: "Alle",
    revisionInclude: "Erklärungen hinzufügen",
    revisionIncludeArabic: "Arabische Erklärungen hinzufügen",
    revisionLand: "Bundesland: {land}",
    revisionDisclaimer: "Erklärungen sind Lernhilfen und kein offizieller Inhalt des BAMF.",
    revisionCount: "{shown} von {matching} passenden Fragen",
    revisionEmpty: "Keine Fragen passen zu dieser Auswahl. Wählen Sie eine andere Auswahl, um ein Lernblatt zu drucken.",
    revisionAnswers: "Lösungen",
    revisionOld: "Ältere Probetests haben nicht gespeichert, welche Fragen falsch waren. Berücksichtigt werden nur die verfügbaren Angaben aus den letzten drei Probetests für dieses Bundesland.",
    revisionArabicLabel: "محتوى تعليمي غير رسمي · Lernhilfe, nicht offiziell · Learning aid, not official",
    calendarHeading: "Kalender",
    calendarIntro: "Wählen Sie für jeden Tagestyp eine Startzeit. Alle Zeiten gelten für Europe/Berlin.",
    calendarTime: "Startzeit",
    calendarIncludeExam: "Prüfung zusätzlich als ganztägigen Termin hinzufügen",
    calendarExport: "In Kalender exportieren",
    calendarInfo: "Die .ics-Datei wird in Ihrem Browser erstellt; ein Kalenderkonto ist nicht nötig. Jedes Datum behält dieselbe Termin-ID. Kalender mit Aktualisierungsfunktion ersetzen beim Import eines neuen Plans frühere Termine. Manche Kalender können Duplikate anlegen.",
    calendarRemoved: "Wenn ein zuvor exportierter Tag jetzt kein Lerntag mehr ist, löschen Sie diesen Termin aus Ihrem Kalender, falls er dort noch steht.",
    calendarEmpty: "Es gibt keine kommenden Lerntage zum Exportieren. Planen Sie Lernzeit oder fügen Sie die Prüfung hinzu.",
    calendarInvalid: "Geben Sie für jeden Tagestyp eine gültige Startzeit ein.",
    calendarDst: "Wenn eine Startzeit bei der Umstellung auf Sommerzeit nicht existiert, beginnt der Termin eine Stunde später.",
    calendarCount: "Termine in diesem Export: {count}",
    calendarDownloaded: "Kalenderdatei heruntergeladen.",
    calendarFailed: "Die Kalenderdatei konnte nicht heruntergeladen werden.",
    calendarNotSaved: "Ihre Kalendereinstellungen konnten in diesem Browser nicht gespeichert werden.",
    calendarStudyTitle: "Einbürgerungstest: Lerneinheit",
    calendarReviewTitle: "Einbürgerungstest: Abschlusswiederholung",
    calendarExamTitle: "Einbürgerungstest",
    calendarDescription: "{minutes} Min.; {shift}, {questions} geplante Fragen.",
    calendarOpenTrainer: "Trainer öffnen",
    planMissedNotice:
      "Willkommen zurück. Seit Ihrem letzten Besuch sind {count} geplante Lerntage vergangen. Ihre noch offenen neuen Fragen werden auf die verbleibenden Tage verteilt, fällige Wiederholungen haben Vorrang. Verpasste Tage zählen nicht als Fehler.",
    planMissedNoticeOne:
      "Willkommen zurück. Seit Ihrem letzten Besuch ist 1 geplanter Lerntag vergangen. Ihre noch offenen neuen Fragen werden auf die verbleibenden Tage verteilt, fällige Wiederholungen haben Vorrang. Verpasste Tage zählen nicht als Fehler.",
    planTodayTypeLabel: "Heute ist",
    planPausedUntil: "Ihr Plan ist bis {date} pausiert.",
    planPauseLabel: "Plan pausieren bis",
    planPauseButton: "Plan pausieren",
    planResumeButton: "Plan jetzt fortsetzen",
    planPauseInvalid: "Bitte ein Datum nach heute wählen.",
    planDeleteButton: "Lernplan löschen",
    planDeleteConfirm:
      "Lernplan löschen? Ihr Fragenfortschritt bleibt gespeichert.",
    planDeleteYes: "Ja, Plan löschen",
    planDeleteCancel: "Abbrechen",
    planDeleted:
      "Der Lernplan wurde gelöscht. Ihr Fragenfortschritt bleibt erhalten.",
    planNoFailureNote:
      "Vergangene Tage werden nie als Fehler markiert, und es gibt keine Serie, die verloren gehen kann.",
    reviewEmpty: "Für diesen Durchgang sind keine Fragen bereit.",
    reviewDoneTitle: "Wiederholung abgeschlossen",
    reviewDoneScore: "{right} von {done} richtig.",
    reviewRemainingOne: "Noch 1 Frage heute fällig.",
    reviewRemainingMany: "Noch {count} Fragen heute fällig.",
    reviewRemainingNone: "Alle für heute fälligen Fragen sind erledigt.",
    reviewNextDue: "Nächste Wiederholung fällig am {date}.",
    reviewAnother: "Weitere Wiederholung starten",
    reviewBackHome: "Zur Startseite",
    reviewFinish: "Wiederholung beenden",
    practiceEyebrow: "Üben",
    practiceTitle: "Thema wählen",
    practiceIntro:
      "Ungesehene Fragen kommen zuerst. Die richtige Antwort siehst du sofort.",
    practiceSetAll: "Alle 310 Fragen",
    practiceSetBrandenburg: "Brandenburg (10 Landesfragen)",
    practiceSetImages: "Bildfragen",
    practiceStats: "{mastered} gelernt · {seen} gesehen",
    practiceStatsWeak: " · {weak} schwach",
    unknownSet: "Unbekannter Übungsordner.",
    setFinished: "Ordner geschafft 🎉",
    setScore: "{right} von {done} richtig.",
    backToTopics: "Zurück zu den Themen",
    practiceProgress: "{pos}/{total} · {right}/{done} richtig",
    practiceResume: "Übung fortsetzen",
    practiceEnd: "Übung beenden",
    practiceConflictTitle: "Du hast eine unvollendete Übung",
    practiceConflictText: "Du hast {saved} noch nicht beendet. Setze diese Übung fort oder ersetze sie durch eine neue Übung: {next}.",
    practiceReplace: "Ersetzen durch {next}",
    practiceSaveFailed: "Diese Übung konnte nicht gespeichert werden. Du kannst weiterüben, aber die Übung lässt sich nach dem Verlassen oder Neuladen nicht fortsetzen.",
    back: "← Zurück",
    skip: "Überspringen →",
    next: "Weiter →",
    topicBarLabel: "{mastered} von {total} gelernt",
    mockEyebrow: "Probetest",
    mockTitle: "Wie in der echten Prüfung",
    mockIntro:
      "{total} Fragen: 30 zufällige allgemeine Fragen + 3 Brandenburg-Fragen. 60 Minuten. Du bestehst mit {pass} richtigen Antworten. Die Auswertung siehst du erst am Ende.",
    startMock: "Probetest starten",
    timeLeft: "Verbleibende Zeit",
    mockAnswered: "{answered}/{total} beantwortet",
    questionOf: "Frage {n} von {total}",
    questionN: "Frage {n}",
    questionNAnswered: "Frage {n}, beantwortet",
    allQuestionsFinishEarly: "Alle Fragen · früher beenden",
    markForReview: "Zur Überprüfung markieren",
    markedCount: "Markiert: {n}",
    markedSuffix: ", markiert",
    nextMarkedQuestion: "Nächste markierte Frage",
    finishTest: "Test beenden",
    finishTestNow: "Test jetzt beenden",
    finishConfirm: "{open} Frage(n) noch nicht beantwortet. Trotzdem beenden?",
    result: "Ergebnis",
    passed: "Bestanden ✓",
    notPassed: "Noch nicht bestanden",
    resultMeta: "Bestehensgrenze {pass} · Zeit {time} · {answered} beantwortet",
    mockCopyResult: "Ergebnis kopieren",
    mockCopiedResult: "Kopiert",
    mockCopyResultFailed: "Ergebnis konnte nicht kopiert werden.",
    newMock: "Neuer Probetest",
    markedQuestions: "Markierte Fragen ({n})",
    markedCorrect: "Richtig",
    markedWrong: "Falsch",
    markedUnanswered: "Nicht beantwortet",
    reviewMistakes: "Fehlerüberblick",
    practiceReviewMistakes: "Fehler ansehen",
    noMistakes: "Keine Fehler. Sehr gut!",
    weakEyebrow: "Schwachstellen",
    weakTitle: "Fragen zum Wiederholen",
    weakIntro:
      "Eine Frage bleibt hier, bis du sie {streak}-mal hintereinander richtig beantwortest.",
    weakEmpty:
      "Gerade keine Schwachstellen. Übe oder mach einen Probetest; falsch beantwortete Fragen erscheinen hier.",
    practiseWeak: "Schwachstellen üben ({count})",
    colQuestion: "Frage",
    colWrong: "Falsch",
    colStreak: "Serie",
    weakCleared: "Alle Schwachstellen geschafft 🎉",
    weakNone: "Keine Schwachstellen",
    weakClearedText:
      "Du hast alle {total} Fragen zweimal hintereinander richtig beantwortet.",
    weakNothing: "Gerade nichts zu wiederholen.",
    inARow: "In Folge: {run}/{streak}",
    backPlain: "Zurück",
    weakBackLink: "← Schwachstellen",
    weakSessionProgress: "{cleared}/{total} geschafft · {left} übrig",
    progressEyebrow: "Fortschritt",
    progressTitle: "Nach Thema",
    progressLegend: "{learned} = 2× hintereinander richtig · {seen} · {weak}",
    progressLegendMid: "= 2× hintereinander richtig ·",
    overall: "Gesamt",
    overallLearned: "{mastered}/{total} gelernt",
    progressStats: "{seen} gesehen · {weak} schwach",
    progressAccuracy:
      "{seen} gesehen · {weak} schwach · Trefferquote {accuracy}",
    appearance: "Darstellung",
    backupTitle: "Backup & Wiederherstellen",
    backupIntro:
      "Sichere deinen Fortschritt und deine Schwachstellen als JSON oder stelle sie aus einer Datei wieder her.",
    backupExport: "JSON-Backup exportieren",
    backupExportCsv: "Fortschritt als CSV exportieren",
    progressPrint: "Drucken",
    progressCopyMarkdown: "Als Markdown kopieren",
    progressCopiedMarkdown: "Fortschritt als Markdown kopiert.",
    progressCopyFailed: "Fortschritt konnte nicht kopiert werden.",
    progressDownloadMarkdown: "Als .md herunterladen",
    progressDownloadedMarkdown: "Fortschritt als Markdown heruntergeladen.",
    progressPractiseTopic: "Thema üben",
    progressPractiseTopicAria: "Thema üben: {topic}",
    backupCsvExported: "Fortschritts-CSV heruntergeladen.",
    backupImport: "JSON-Backup importieren",
    backupConfirm:
      "Aktuellen Fortschritt durch {count} gespeicherte Frage(n) aus diesem Backup ersetzen?",
    backupImported: "Backup wiederhergestellt ({count} gespeicherte Fragen).",
    backupExported: "Backup-Datei heruntergeladen.",
    backupInvalid:
      "Backup konnte nicht importiert werden: {reason}. Dein gespeicherter Fortschritt wurde nicht verändert.",
    resetProgress: "Fortschritt zurücksetzen",
    resetConfirm: "Allen gespeicherten Fortschritt auf diesem Gerät löschen?",
    pictureAlt: "Bild zu Frage {id}",
    yourAnswer: "Deine Antwort",
    correctFlag: "Richtig",
    correctFeedback: "Richtig!",
    notQuite: "Leider falsch. Richtig ist {key}.",
    notAnswered: "Nicht beantwortet. Richtig ist {key}.",
    explanation: "Erklärung",
    why: "Warum",
    trap: "Falle",
    trick: "Tipp",
    enlargePicture: "Bild vergrößern: {alt}",
    enlargedPicture: "Vergrößertes Bild",
    closePicture: "Vergrößertes Bild schließen",
    brandenburgBadge: "Brandenburg {n}",
    numberBadge: "Nr. {n}",
    keyboardHint: "Tasten 1-4 wählen eine Antwort, Enter geht weiter.",
    shortcutsButton: "Tastenkürzel (?)",
    shortcutsTitle: "Tastenkürzel",
    shortcutsClose: "Schließen",
    shortcutAnswer: "Antwort A–D wählen",
    shortcutNext: "Nächste Frage",
    shortcutHelp: "Diese Hilfe öffnen oder schließen",
    shortcutClose: "Dialog schließen",
    copyQuestion: "Kopieren",
    copyQuestionDone: "Frage kopiert.",
    copyQuestionFailed: "Frage konnte nicht kopiert werden.",
    weakDownloadMarkdown: "Als .md herunterladen",
    weakDownloadedMarkdown: "Schwachstellen als Markdown heruntergeladen.",
    weakCopyMarkdown: "Als Markdown kopieren",
    weakCopiedShort: "Kopiert",
    weakCopiedMarkdown: "Schwachstellen als Markdown kopiert.",
    weakCopyMarkdownFailed: "Schwachstellen konnten nicht kopiert werden.",
    weakSearchLabel: "Schwachstellen durchsuchen",
    weakSearchPlaceholder: "Nummer oder Wort, z. B. G12 oder Berlin",
    weakSortLabel: "Sortieren nach",
    weakSortDefault: "Standardreihenfolge",
    weakSortMisses: "Meiste Fehler zuerst",
    weakSortNumber: "Fragennummer",
    weakShown: "{shown} von {total} angezeigt",
    weakNoMatch: "Keine Schwachstelle passt zu deiner Suche.",
    weakTopicLabel: "Thema",
    weakTopicAll: "Alle Themen",
    weakClearFilters: "Filter zurücksetzen",
    weakOpenQuestion: "Frage {id} öffnen: {question}",
  },
};

export function fill(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(vars, key) ? String(vars[key]) : match,
  );
}

export function loadLocale(kv: KV): Locale {
  const raw = kv.getItem(LOCALE_KEY);
  if (!raw) return "en";
  try {
    const parsed = LocaleSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : "en";
  } catch {
    return "en";
  }
}

export function saveLocale(kv: KV, locale: Locale): void {
  kv.setItem(LOCALE_KEY, JSON.stringify(LocaleSchema.parse(locale)));
}

export function applyLocale(
  locale: Locale,
  root: HTMLElement = document.documentElement,
): void {
  root.lang = locale;
  const strings = STRINGS[locale];
  document.title = strings.documentTitle;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", strings.metaDescription);
}

export function practiceSetTitle(
  key: string,
  t: UIStrings,
  officialTitle: string,
): string {
  if (key === "all") return t.practiceSetAll;
  if (key === "brandenburg" || key === "berlin")
    return t.practiceSetBrandenburg;
  if (key === "images") return t.practiceSetImages;
  return officialTitle;
}
