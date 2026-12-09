import definition from "./definition.json" with {type:"json"};
import {createTurtleshieldDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createTurtleshieldDescriptor(definition),hostRequirements:[]});
