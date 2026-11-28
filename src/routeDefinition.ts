import { TaskResponse } from "@devvit/web/server";
import { SettingsValidationResponse, TriggerResponse, UiResponse } from "@devvit/web/shared";
import { Context, Hono, TypedResponse } from "hono";
import { ContentfulStatusCode } from "hono/utils/http-status";
import { InvalidJSONValue, JSONParsed, JSONValue } from "hono/utils/types";

export enum DevvitRouteType {
    Trigger = "Trigger",
    Task = "Task",
    SettingsValidator = "SettingsValidator",
    Menu = "Menu",
    Form = "Form",
    ExternalEndpoint = "ExternalEndpoint",
    Api = "Api",
}

type JSONRespondReturn<T extends JSONValue | object | InvalidJSONValue, U extends ContentfulStatusCode> = Response & TypedResponse<JSONParsed<T>, U, "json">;

type DevvitRouteDefinitionBase = {
    type: DevvitRouteType;
    handler: (c: Context) => Response | Promise<Response>;
};

type TriggerType = "onAppInstall"
    | "onAppUpgrade"
    | "onAutomoderatorFilterComment"
    | "onAutomoderatorFilterPost"
    | "onCommentCreate"
    | "onCommentDelete"
    | "onCommentReport"
    | "onCommentSubmit"
    | "onCommentUpdate"
    | "onMentionInCommentCreate"
    | "onModAction"
    | "onModMail"
    | "onPostCreate"
    | "onPostDelete"
    | "onPostFlairUpdate"
    | "onPostNsfwUpdate"
    | "onPostReport"
    | "onPostSpoilerUpdate"
    | "onPostSubmit"
    | "onPostUpdate";

export type TriggerRouteDefinition = DevvitRouteDefinitionBase & {
    type: DevvitRouteType.Trigger;
    path: `/internal/${string}`;
    triggerType: TriggerType;
    handler: (c: Context) => JSONRespondReturn<TriggerResponse, ContentfulStatusCode> | Promise<JSONRespondReturn<TriggerResponse, ContentfulStatusCode>>;
};

export type ValidationRouteDefinition = DevvitRouteDefinitionBase & {
    type: DevvitRouteType.SettingsValidator;
    path: `/internal/${string}`;
    handler: (c: Context) => JSONRespondReturn<SettingsValidationResponse, ContentfulStatusCode> | Promise<JSONRespondReturn<SettingsValidationResponse, ContentfulStatusCode>>;
};

export type TaskRouteDefinition = DevvitRouteDefinitionBase & {
    type: DevvitRouteType.Task;
    path: `/internal/${string}`;
    jobName: string;
    handler: (c: Context) => JSONRespondReturn<TaskResponse, ContentfulStatusCode> | Promise<JSONRespondReturn<TaskResponse, ContentfulStatusCode>>;
};

export type MenuRouteDefinition = DevvitRouteDefinitionBase & {
    type: DevvitRouteType.Menu;
    path: `/internal/${string}`;
    handler: (c: Context) => JSONRespondReturn<UiResponse, ContentfulStatusCode> | Promise<JSONRespondReturn<UiResponse, ContentfulStatusCode>>;
};

export type FormRouteDefinition = DevvitRouteDefinitionBase & {
    type: DevvitRouteType.Form;
    path: `/internal/${string}`;
    formName: string;
    handler: (c: Context) => JSONRespondReturn<UiResponse, ContentfulStatusCode> | Promise<JSONRespondReturn<UiResponse, ContentfulStatusCode>>;
};

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export type ExternalEndpointRouteDefinition = DevvitRouteDefinitionBase & {
    type: DevvitRouteType.ExternalEndpoint;
    path: `/external/${string}`;
    method: HttpMethod | HttpMethod[];
};

export type ApiRouteDefinition = DevvitRouteDefinitionBase & {
    type: DevvitRouteType.Api;
    path: `/api/${string}`;
    method: HttpMethod | HttpMethod[];
};

export type DevvitRouteDefinition = (TriggerRouteDefinition | ValidationRouteDefinition | TaskRouteDefinition | MenuRouteDefinition | FormRouteDefinition | ExternalEndpointRouteDefinition | ApiRouteDefinition)[];

export function registerRoutes (application: Hono, routes: DevvitRouteDefinition) {
    for (const route of routes) {
        switch (route.type) {
            case DevvitRouteType.Trigger:
            case DevvitRouteType.Task:
            case DevvitRouteType.SettingsValidator:
            case DevvitRouteType.Menu:
            case DevvitRouteType.Form:
                application.post(route.path, route.handler);
                break;
            case DevvitRouteType.ExternalEndpoint:
            case DevvitRouteType.Api:
                application.on(route.method, [route.path], route.handler);
                break;
            default:
                throw new Error(`Unsupported route type: ${route}`);
        }
    }
}
