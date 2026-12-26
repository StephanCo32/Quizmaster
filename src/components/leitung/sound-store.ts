// The Host's own audio files, kept in the TV's browser only: they never leave the device.
export const SOUND_SLOTS = [
    { id: "topic", label: "Neues Thema" },
    { id: "call", label: "Anruf kommt durch" },
    { id: "right", label: "Richtig" },
    { id: "wrong", label: "Falsch" },
    { id: "hint", label: "Tipp" },
    { id: "end", label: "Sendung vorbei" },
] as const;
export type SoundSlot = (typeof SOUND_SLOTS)[number]["id"];
export type OwnSound = { name: string; data: Blob };

// Runs one request and hands back its result once the transaction is through.
function run(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest) {
    return new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open("heisse-leitung", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("sounds");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const transaction = open.result.transaction("sounds", mode);
            const request = work(transaction.objectStore("sounds"));
            transaction.oncomplete = () => resolve(request.result);
            transaction.onabort = () => reject(transaction.error);
            transaction.onerror = () => reject(transaction.error);
        };
    });
}

export const ownSounds = async (slot: SoundSlot) =>
    ((await run("readonly", (store) => store.get(slot))) as OwnSound[] | undefined) ?? [];
export const saveOwnSounds = (slot: SoundSlot, sounds: OwnSound[]) =>
    run("readwrite", (store) => (sounds.length ? store.put(sounds, slot) : store.delete(slot)));
