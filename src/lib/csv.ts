// Excel writes semicolons on a German computer and commas elsewhere; quoted cells may span lines.
export function csvRows(text: string, delimiter: string) {
    const rows: { line: number; cells: string[] }[] = [];
    let cells: string[] = [];
    let cell = "";
    let quoted = false;
    let line = 1;
    let start = 1;
    const endRow = () => {
        cells.push(cell);
        if (cells.some((value) => value.trim())) rows.push({ line: start, cells: cells.map((value) => value.trim()) });
        cells = [];
        cell = "";
    };
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === "\n") line++;
        if (quoted) {
            if (char !== '"') cell += char;
            else if (text[i + 1] === '"') cell += text[++i];
            else quoted = false;
        } else if (char === '"' && !cell) quoted = true;
        else if (char === delimiter) {
            cells.push(cell);
            cell = "";
        } else if (char === "\n") {
            endRow();
            start = line;
        } else if (char !== "\r") cell += char;
    }
    endRow();
    return rows;
}
