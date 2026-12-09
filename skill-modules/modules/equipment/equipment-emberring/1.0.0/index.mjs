import definition from "./definition.json" with {type:"json"};
import {createEmberringDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createEmberringDescriptor(definition),hostRequirements:[]});
