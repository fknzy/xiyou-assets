import definition from "./definition.json" with {type:"json"};
import {createHeavencharmDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createHeavencharmDescriptor(definition),hostRequirements:[]});
