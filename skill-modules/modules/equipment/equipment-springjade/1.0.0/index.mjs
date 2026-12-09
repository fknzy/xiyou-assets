import definition from "./definition.json" with {type:"json"};
import {createSpringjadeDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createSpringjadeDescriptor(definition),hostRequirements:[]});
