export type Seat = { token: string; name: string };

// Each phone keeps its seat, so a reload or a closed tab comes straight back to it.
export const seatKey = (code: string) => `wall-seat:${code}`;
export const keepSeat = (code: string, seat: Seat) => {
    try {
        localStorage.setItem(seatKey(code), JSON.stringify(seat));
    } catch {
        // A phone without storage keeps its seat until the page is left.
    }
};
export const dropSeat = (code: string) => {
    try {
        localStorage.removeItem(seatKey(code));
    } catch {
        // Nothing was kept, so there is nothing to forget.
    }
};
