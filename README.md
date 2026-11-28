This package allows you to define routes for Devvit Web apps in a structure that can then be validated against your devvit.json file.

A provided helper function then registers those routes with a Hono instance, and a validator can be used in your testing suite to check that your devvit.json and configured routes are compatible.

Example route configuration:

```ts
export const routes: DevvitRouteDefinition = [
    {
        type: DevvitRouteType.Trigger,
        triggerType: "onModAction",
        path: "/internal/triggers/mod-action",
        handler: onModAction,
    },
    {
        type: DevvitRouteType.Menu,
        path: "/internal/menus/mop-comments",
        handler: handleMopCommentsMenu,
    },
    {
        type: DevvitRouteType.Form,
        formName: "mopComments",
        path: "/internal/forms/mop-comments",
        handler: handleMopCommentsForm,
    },
];
```

To register routes, call the `registerRoutes` function. For example:

```ts
const application = new Hono();

registerRoutes(application, routes);

const server = createServer(getRequestListener(application.fetch));
server.on("error", (err) => {
    console.error(`server error; ${err.stack}`);
});

const port = getServerPort();
server.listen(port);
```

Finally, a `validateTriggerRoutes` function is provided that takes your routes configuration and your devvit.json file, and returns an array of strings - empty if there are no detected anomalies. You can use that with any testing franework with a suitable assert/expect. For example here's a Vitest example:

```ts
import { assert, test } from "vitest";
import { validateRouteConfig } from "./routeConfigValidator";
import { routes } from "./routes";
import devvitConfig from "../../../devvit.json";
import { AppConfig } from "@devvit/shared-types/schemas/config-file.v1.js";

test("Routes validate successfully", () => {
    assert.deepStrictEqual(validateRouteConfig(routes, devvitConfig as unknown as AppConfig), []);
});
```
