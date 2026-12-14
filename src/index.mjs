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
