import definition from "./definition.json" with {type:"json"};
import {createHarmonybellDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createHarmonybellDescriptor(definition),hostRequirements:[]});
