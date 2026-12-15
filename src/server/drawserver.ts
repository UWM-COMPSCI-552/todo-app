import 'server-only';

import http from 'http';
import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, PORT, ServerToClientEvents } from '../connection';

import { Drawing } from '../Drawing';
import { AbstractChange, Change } from '../Change';

declare global {
  var __drawServer: DrawServer | undefined;
}

export async function getServer() : Promise<DrawServer> {
    if (!globalThis.__drawServer) {
        console.log('Starting draw server...');
        const drawServer = new DrawServer(new http.Server(), PORT);
        globalThis.__drawServer = drawServer;
    }
    return globalThis.__drawServer;
}

export type ServerSocket = Server<ClientToServerEvents,ServerToClientEvents>;
export type ClientSocket = Socket<ClientToServerEvents,ServerToClientEvents>;

export interface DrawingServerInfo {
    //drawing: Drawing; // ? DO we need this?
    history : Change[];
}

export class DrawServer {
    private readonly server : ServerSocket;
    private readonly drawings : Map<string,DrawingServerInfo> = new Map();

    constructor (webserver : http.Server, port: number) {
        const server :ServerSocket = new Server(webserver, {cors:{
            origin: "*",
            credentials: false
        }});
        this.server = server;
        server.of(/^\/[^\/]+\/$/).on("connection", (client) => {
            let info = this.drawings.get(client.nsp.name);
            if (info === undefined) {
                // assume the nsp.name is good and must be a new drawing
                info = { history: [] }
                this.drawings.set(client.nsp.name, info);
            }
            client.on("disconnect", () => {
                // nothing?
            });
            client.on("propose", (change, version) => {
                if (typeof change === "object") {
                    change = AbstractChange.fromJSON(change);
                }
                if (version === info.history.length) {
                    client.emit("accept", version);
                } else {
                    client.emit("reject", version);
                    return;
                }
                info.history.push(change);
                client.broadcast.emit("update", change, version);
            });
            for (const [i,ch] of info.history.entries()) {
                client.emit("update", ch, i);
            }
        });
        server.listen(port);
    }

    async shutdown() {
        await this.server.close();
        globalThis.__drawServer = undefined;
    }
}
