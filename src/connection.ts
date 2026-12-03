import { Change } from './Change';
export const PORT = 54181;

interface ClientToServerEvents {
    propose(change:Change, version:number):void;
}

interface ServerToClientEvents {
    update(change:Change, version:number):void;
    accept(version:number):void;
    reject(version:number):void;
}