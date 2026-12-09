import definition from "./definition.json" with {type:"json"};
import {createSoulbladeDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createSoulbladeDescriptor(definition),hostRequirements:[]});
