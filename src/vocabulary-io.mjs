import {publish,readRecord} from "./campaign-store.mjs";
import {compileVocabulary} from "./vocabulary.mjs";
function saveVocabulary(path,library){compileVocabulary(library);publish(path,library);}
function loadVocabulary(path){const library=readRecord(path);compileVocabulary(library);return library;}
export {saveVocabulary,loadVocabulary};
