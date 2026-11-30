import { AppConfig, AppSettingConfig } from "@devvit/shared-types/schemas/config-file.v1.js";
import { ApiRouteDefinition, DevvitRouteDefinition, DevvitRouteType, ExternalEndpointRouteDefinition, FormRouteDefinition, MenuRouteDefinition, TaskRouteDefinition, TriggerRouteDefinition, ValidationRouteDefinition } from "./routeDefinition.js";

const internalPathRegex = /^\/internal\/.+/;
const externalPathRegex = /^\/external\/.+/;
const apiPathRegex = /^\/api\/.+/;

function validateTriggerRoutes (triggerRoutes: TriggerRouteDefinition[], config: AppConfig): string[] {
    const errors: string[] = [];

    const seenTriggerTypes = new Set<string>();
    // Validate that each trigger route corresponds to a defined trigger in the config
    for (const route of triggerRoutes) {
        if (seenTriggerTypes.has(route.triggerType)) {
            errors.push(`Duplicate trigger route for '${route.triggerType}'`);
            continue;
        }

        seenTriggerTypes.add(route.triggerType);

        if (!internalPathRegex.test(route.path)) {
            errors.push(`Trigger route for '${route.triggerType}' has an invalid path '${route.path}'`);
            continue;
        }

        if (!config.triggers) {
            errors.push(`No triggers defined in the config, but trigger route for '${route.triggerType}' exists`);
            continue;
        }

        const trigger = config.triggers[route.triggerType];
        if (!trigger) {
            errors.push(`Trigger route for '${route.triggerType}' is not defined in the config`);
            continue;
        }

        if (trigger !== route.path) {
            errors.push(`Trigger route for '${route.triggerType}' has path '${route.path}' which does not match config path '${trigger}'`);
            continue;
        }
    }

    if (config.triggers) {
        for (const triggerType of Object.keys(config.triggers)) {
            const route = triggerRoutes.find(r => r.triggerType === triggerType);
            if (!route) {
                errors.push(`Trigger '${triggerType}' is defined in the config but has no corresponding route`);
            }
        }
    }

    return errors;
}

function getValidatorRoutes (settings: Record<string, AppSettingConfig> | undefined): string[] {
    if (!settings) {
        return [];
    }

    return Object.entries(settings).flatMap(([, value]) => {
        if (value.type === "group") {
            return getValidatorRoutes(value.fields);
        }

        if (value.validationEndpoint) {
            return [value.validationEndpoint];
        }
        return [];
    });
}

function validateSettingsValidatorRoutes (validationRoutes: ValidationRouteDefinition[], config: AppConfig): string[] {
    const errors: string[] = [];

    const validatorRoutesInConfig = new Set([
        ...getValidatorRoutes(config.settings?.subreddit),
        ...getValidatorRoutes(config.settings?.global),
    ]);

    const seenValidationRoutes = new Set<string>();
    for (const route of validationRoutes) {
        if (seenValidationRoutes.has(route.path)) {
            errors.push(`Duplicate validation route for '${route.path}'`);
            continue;
        }
        seenValidationRoutes.add(route.path);
        if (!validatorRoutesInConfig.has(route.path)) {
            errors.push(`Validation route for '${route.path}' is not defined in the config`);
        }
    }

    for (const route of validatorRoutesInConfig) {
        if (!validationRoutes.some(r => r.path === route)) {
            errors.push(`Validation route for '${route}' is defined in the config but has no corresponding route`);
        }

        if (!internalPathRegex.test(route)) {
            errors.push(`Validation route for '${route}' has an invalid path '${route}'`);
        }
    }

    return errors;
}

function validateTaskRoutes (taskRoutes: TaskRouteDefinition[], config: AppConfig): string[] {
    const errors: string[] = [];

    const taskRoutesInConfig: Record<string, string> = {};
    if (config.scheduler?.tasks) {
        for (const taskName in config.scheduler.tasks) {
            const taskConfig = config.scheduler.tasks[taskName];
            if (typeof taskConfig === "string") {
                taskRoutesInConfig[taskName] = taskConfig;
            } else {
                taskRoutesInConfig[taskName] = taskConfig.endpoint;
            }
        }
    }

    const seenTaskRoutes = new Set<string>();
    for (const route of taskRoutes) {
        if (seenTaskRoutes.has(route.path)) {
            errors.push(`Duplicate task route for '${route.path}'`);
            continue;
        }
        seenTaskRoutes.add(route.path);

        if (!internalPathRegex.test(route.path)) {
            errors.push(`Task route for job '${route.jobName}' has an invalid path '${route.path}'`);
            continue;
        }

        const taskConfigEntry = taskRoutesInConfig[route.jobName];
        if (!taskConfigEntry) {
            errors.push(`Task route for job '${route.jobName}' is not defined in the config`);
            continue;
        }

        if (taskConfigEntry !== route.path) {
            errors.push(`Task route for job '${route.jobName}' has a mismatched path. Expected '${taskConfigEntry}', got '${route.path}'`);
            continue;
        }
    }

    for (const taskName in taskRoutesInConfig) {
        if (!taskRoutes.some(r => r.jobName === taskName)) {
            errors.push(`Task route for job '${taskName}' is defined in the config but has no corresponding route`);
        }
    }

    return errors;
}

function validateMenuRoutes (menuRoutes: MenuRouteDefinition[], config: AppConfig): string[] {
    const menuRoutesInConfig = new Set<string>();
    if (config.menu?.items) {
        for (const menuItem of config.menu.items) {
            menuRoutesInConfig.add(menuItem.endpoint);
        }
    }

    const errors: string[] = [];
    const seenMenuRoutes = new Set<string>();
    for (const route of menuRoutes) {
        if (seenMenuRoutes.has(route.path)) {
            errors.push(`Duplicate menu route for '${route.path}'`);
            continue;
        }
        seenMenuRoutes.add(route.path);

        if (!internalPathRegex.test(route.path)) {
            errors.push(`Menu route for path '${route.path}' has an invalid path`);
            continue;
        }

        if (!menuRoutesInConfig.has(route.path)) {
            errors.push(`Menu route for path '${route.path}' is not defined in the config`);
        }
    }

    for (const menuPath of menuRoutesInConfig) {
        if (!menuRoutes.some(r => r.path === menuPath)) {
            errors.push(`Menu route for path '${menuPath}' is defined in the config but has no corresponding route`);
        }
    }

    return errors;
}

function validateFormRoutes (formRoutes: FormRouteDefinition[], config: AppConfig): string[] {
    const formRoutesInConfig: Record<string, string> = {};
    if (config.forms) {
        for (const [formName, endpoint] of Object.entries(config.forms)) {
            formRoutesInConfig[endpoint] = formName;
        }
    }

    const errors: string[] = [];
    const seenFormRoutes = new Set<string>();
    for (const route of formRoutes) {
        if (seenFormRoutes.has(route.path)) {
            errors.push(`Duplicate form route for '${route.path}'`);
            continue;
        }
        seenFormRoutes.add(route.path);

        if (!internalPathRegex.test(route.path)) {
            errors.push(`Form route for path '${route.path}' has an invalid path`);
            continue;
        }

        if (!formRoutesInConfig[route.path]) {
            errors.push(`Form route for path '${route.path}' is not defined in the config`);
        }
    }

    for (const formName of Object.values(formRoutesInConfig)) {
        if (!formRoutes.some(r => r.formName === formName)) {
            errors.push(`Form route for form '${formName}' is defined in the config but has no corresponding route`);
        }
    }

    return errors;
}

type ExternalEndpointScope = "global" | "install";

function validateExternalEndpointRoutes (externalEndpointRoutes: ExternalEndpointRouteDefinition[], config: AppConfig): string[] {
    const errors: string[] = [];

    const externalEndpointsInConfig = new Set<string>();
    if (config.server?.externalEndpoints) {
        const definedEndpoints = config.server.externalEndpoints;
        for (const endpoint of Object.values(definedEndpoints)) {
            externalEndpointsInConfig.add(endpoint.endpoint);
            const scopes = endpoint.scopes as unknown as ExternalEndpointScope[];
            if (scopes.length === 0) {
                errors.push(`External endpoint '${endpoint.endpoint}' must have the 'global' scope defined`);
            } else if (scopes.includes("install")) {
                errors.push(`External endpoint '${endpoint.endpoint}' has 'install' scope defined`);
            }
        }
    }

    const seenExternalEndpointRoutes = new Set<string>();
    for (const route of externalEndpointRoutes) {
        const methods = typeof route.method === "string" ? [route.method] : route.method;
        for (const method of methods) {
            if (seenExternalEndpointRoutes.has(`${method}:${route.path}`)) {
                errors.push(`Duplicate external endpoint route for ${method} '${route.path}'`);
                continue;
            }
            seenExternalEndpointRoutes.add(`${method}:${route.path}`);
        }

        if (!externalPathRegex.test(route.path)) {
            errors.push(`External endpoint route for path '${route.path}' has an invalid path`);
            continue;
        }

        if (!externalEndpointsInConfig.has(route.path)) {
            errors.push(`External endpoint route for '${route.path}' is not defined in the config`);
        }
    }

    for (const endpoint of externalEndpointsInConfig) {
        if (!externalEndpointRoutes.some(r => r.path === endpoint)) {
            errors.push(`External endpoint '${endpoint}' is defined in the config but has no corresponding route`);
        }
    }

    return errors;
}

function validateApiRoutes (apiRoutes: ApiRouteDefinition[]): string[] {
    const errors: string[] = [];

    const seenApiRoutes = new Set<string>();
    for (const route of apiRoutes) {
        if (seenApiRoutes.has(route.path)) {
            errors.push(`Duplicate API route for '${route.path}'`);
            continue;
        }
        seenApiRoutes.add(route.path);

        if (!apiPathRegex.test(route.path)) {
            errors.push(`API route for path '${route.path}' has an invalid path`);
            continue;
        }
    }

    return errors;
}

export function validateRouteConfig (routeDefinition: DevvitRouteDefinition, configInput: AppConfig | string): string[] {
    let config: AppConfig;
    if (typeof configInput === "string") {
        try {
            config = JSON.parse(configInput) as AppConfig;
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e);
            return [`Failed to parse config: ${message}`];
        }
    } else {
        config = configInput;
    }

    const errors: string[] = [];

    const triggerRoutes = routeDefinition.filter(route => route.type === DevvitRouteType.Trigger);
    errors.push(...validateTriggerRoutes(triggerRoutes, config));

    const validationRoutes = routeDefinition.filter(route => route.type === DevvitRouteType.SettingsValidator);
    errors.push(...validateSettingsValidatorRoutes(validationRoutes, config));

    const taskRoutes = routeDefinition.filter(route => route.type === DevvitRouteType.Task);
    errors.push(...validateTaskRoutes(taskRoutes, config));

    const menuRoutes = routeDefinition.filter(route => route.type === DevvitRouteType.Menu);
    errors.push(...validateMenuRoutes(menuRoutes, config));

    const formRoutes = routeDefinition.filter(route => route.type === DevvitRouteType.Form);
    errors.push(...validateFormRoutes(formRoutes, config));

    const externalEndpointsRoutes = routeDefinition.filter(route => route.type === DevvitRouteType.ExternalEndpoint);
    errors.push(...validateExternalEndpointRoutes(externalEndpointsRoutes, config));

    const apiRoutes = routeDefinition.filter(route => route.type === DevvitRouteType.Api);
    errors.push(...validateApiRoutes(apiRoutes));

    return errors;
}
