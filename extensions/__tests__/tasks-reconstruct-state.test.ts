// ABOUTME: Tests that reconstructing task state tolerates tool results without a tasks array.
// ABOUTME: Guards against a crash in agent_end/tool_call after history with partial details.

import { describe, it, expect } from "vitest";
import tasksExtension from "../tasks.ts";

function makePi() {
	const handlers: Record<string, any> = {};
	const api: any = {
		on: (event: string, handler: any) => {
			handlers[event] = handler;
		},
		registerTool: () => {},
		registerCommand: () => {},
		sendMessage: () => {},
	};
	tasksExtension(api);
	return { handlers };
}

function makeCtx(branch: any[]) {
	return {
		hasUI: false,
		ui: {
			setStatus: () => {},
			setWidget: () => {},
			notify: () => {},
		},
		sessionManager: {
			getBranch: () => branch,
		},
	} as any;
}

describe("tasks state reconstruction", () => {
	it("keeps an empty list when a tool result has details without tasks", async () => {
		const { handlers } = makePi();
		const ctx = makeCtx([
			{
				type: "message",
				message: { role: "toolResult", toolName: "tasks", details: { action: "add" } },
			},
		]);

		await handlers.session_start({}, ctx);
		await expect(handlers.agent_end({}, ctx)).resolves.toBeUndefined();
		expect(await handlers.tool_call({ toolName: "bash" }, ctx)).toEqual({ block: false });
	});

	it("restores a valid task list after a partial tool result", async () => {
		const { handlers } = makePi();
		const ctx = makeCtx([
			{
				type: "message",
				message: { role: "toolResult", toolName: "tasks", details: {} },
			},
			{
				type: "message",
				message: {
					role: "toolResult",
					toolName: "tasks",
					details: {
						action: "add",
						tasks: [{ id: 1, text: "Ship fix", status: "idle" }],
						nextId: 2,
					},
				},
			},
		]);

		await handlers.session_start({}, ctx);
		const result = await handlers.tool_call({ toolName: "bash" }, ctx);
		expect(result.block).toBe(true);
		expect(result.reason).toContain("No task is in progress");
	});
});
