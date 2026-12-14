// Supported v1 SDK. Low-level helpers remain internal.
export {search as searchSorting,evaluate as evaluateSorting,execute as executeSorting} from "./core.mjs";
export {searchPrograms,evaluateProgram,executeProgram} from "./register.mjs";
export {searchTrees,evaluateTree,executeTree} from "./expression.mjs";
export {composeSearch} from "./compositional.mjs";
export {libraryFromRun,validateLibrary,transferSearch,validateAcrossWidths} from "./knowledge.mjs";
export {saveLibrary,loadLibrary} from "./library-io.mjs";
export {synthesizeGraph,graphExecute,graphClosure,graphVerify} from "./graph.mjs";
export {synthesizeStencil,applyStencil,verifyPolynomials} from "./stencil.mjs";
export {synthesizeFeedback,feedbackTrace,verifyFeedback} from "./feedback.mjs";
export {normalizePlan} from "./campaign-model.mjs";
export {runCampaign} from "./campaign.mjs";
export {runAdaptive} from "./adaptive.mjs";
export {loadCatalog} from "./catalog-io.mjs";
export {mergeCatalogs,moduleSource,reportMarkdown} from "./catalog.mjs";
export {renderWorkstation} from "./workstation.mjs";
export {startLab} from "./lab-server.mjs";
// v2 typed language and recursive vocabulary SDK.
export {vocabularyInfo,inputCases as enumerateVocabularyInputs} from "./vocabulary-core.mjs";
export {taskSpec,normalizeTask,emptyVocabulary,executeVocabulary,analyzeVocabulary,searchVocabulary,promoteDiscovery,transferVocabulary} from "./vocabulary.mjs";
export {runVocabularyStudy} from "./vocabulary-study.mjs";
export {saveVocabulary,loadVocabulary} from "./vocabulary-io.mjs";
export {normalizeCurriculum,runVocabularyCurriculum} from "./vocabulary-curriculum.mjs";
export {vocabularyModuleSource,vocabularyReport} from "./vocabulary-export.mjs";
// v3 symbolic invention SDK.
export {wordEval,inspectWord,symbolicCheck} from "./wide-word.mjs";
export {wideSequence,extractAbstractions,pruneAbstractions,inventObjectives,discoverEquivalent,inventionStudy} from "./invention.mjs";
export {nativeWordSource,nativeFixtures} from "./native-word.mjs";
export {buildWordDag,expandWordDag,executeWordDag,qualifyWordDag,multiWidthStudy} from "./word-dag.mjs";
// v4 autonomous research cycle.
export {cycleConfig,objectiveAt,macroSearch,autonomousStudy} from "./autonomous-core.mjs";
export {campaignStudy} from "./autonomous-study.mjs";
export {runAutonomousCycle} from "./autonomous-store.mjs";
