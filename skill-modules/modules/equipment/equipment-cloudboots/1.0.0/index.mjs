import definition from "./definition.json" with {type:"json"};
import {createCloudbootsDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createCloudbootsDescriptor(definition),hostRequirements:[]});
