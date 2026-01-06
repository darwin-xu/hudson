import { MCPClient } from '../src/mcp/client';

describe('MCPClient', () => {
    let client: MCPClient;

    beforeEach(() => {
        client = new MCPClient([]);
    });

    afterEach(async () => {
        if (client.isConnected()) {
            await client.disconnect();
        }
    });

    describe('connect', () => {
        it('should connect successfully', async () => {
            await client.connect();
            expect(client.isConnected()).toBe(true);
        });

        it('should discover tools on connect', async () => {
            await client.connect();
            const tools = client.getAvailableTools();
            expect(tools.length).toBeGreaterThan(0);
        });
    });

    describe('executeTool', () => {
        beforeEach(async () => {
            await client.connect();
        });

        it('should execute tool successfully', async () => {
            const result = await client.executeTool('read_file', {
                path: '/test/file.txt',
            });
            expect(result.success).toBe(true);
        });

        it('should return error for unknown tool', async () => {
            const result = await client.executeTool('unknown_tool', {});
            expect(result.success).toBe(false);
            expect(result.error).toContain('not found');
        });

        it('should throw if not connected', async () => {
            await client.disconnect();
            await expect(client.executeTool('read_file', { path: '/test' })).rejects.toThrow(
                'not connected'
            );
        });
    });

    describe('getAvailableTools', () => {
        it('should return empty list before connect', () => {
            const tools = client.getAvailableTools();
            expect(tools).toEqual([]);
        });

        it('should return tools after connect', async () => {
            await client.connect();
            const tools = client.getAvailableTools();
            expect(tools.length).toBeGreaterThan(0);
            expect(tools[0]).toHaveProperty('name');
            expect(tools[0]).toHaveProperty('description');
            expect(tools[0]).toHaveProperty('parameters');
        });
    });

    describe('disconnect', () => {
        it('should disconnect successfully', async () => {
            await client.connect();
            expect(client.isConnected()).toBe(true);

            await client.disconnect();
            expect(client.isConnected()).toBe(false);
        });

        it('should clear tools on disconnect', async () => {
            await client.connect();
            expect(client.getAvailableTools().length).toBeGreaterThan(0);

            await client.disconnect();
            expect(client.getAvailableTools()).toEqual([]);
        });
    });
});
