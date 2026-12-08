function stripYamlComment(line) {
  let quote = null;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quote) {
      if (character === "\\") index += 1;
      else if (character === quote) quote = null;
    } else if (character === '"' || character === "'") quote = character;
    else if (character === "#" && (index === 0 || /\s/.test(line[index - 1])))
      return line.slice(0, index);
  }
  return line;
}

export function analyzeCiOrder(ciFiles, generateCommand, typesCommand) {
  const jobs = [];
  let unsupported = false;
  for (const { path: filePath, text } of ciFiles) {
    const lines = text.split(/\r?\n/);
    let job = "implicit";
    let inJobs = false;
    const runs = [];
    for (let index = 0; index < lines.length; index += 1) {
      const raw = lines[index];
      const clean = stripYamlComment(raw);
      if (!clean.trim()) continue;
      const indentation = clean.length - clean.trimStart().length;
      if (/^\s*(?:-\s+)?if\s*:/.test(clean)) {
        unsupported = true;
        continue;
      }
      if (indentation === 0 && clean.trim() === "jobs:") {
        inJobs = true;
        continue;
      }
      if (inJobs && indentation === 2 && /^[\w-]+:\s*$/.test(clean.trim())) {
        job = clean.trim().slice(0, -1);
        continue;
      }
      const inline = clean.match(/^\s*-\s+run:\s*(.*)$/);
      const property = clean.match(/^\s+run:\s*(.*)$/);
      if (!inline && !property) continue;
      const match = inline ?? property;
      const runIndent = match[0].indexOf("r");
      let command = match[1].trim();
      if (command === "|" || command === ">" || command === "|-" || command === ">-") {
        const block = [];
        index += 1;
        while (index < lines.length) {
          const next = stripYamlComment(lines[index]);
          if (next.trim() && next.length - next.trimStart().length <= runIndent) {
            index -= 1;
            break;
          }
          if (next.trim()) block.push(next.trim());
          index += 1;
        }
        command = block.join("\n");
      }
      if (!command || command.includes("${{") || command.includes("{{")) {
        unsupported = true;
        continue;
      }
      runs.push({ filePath, job, command });
    }
    jobs.push(...runs);
  }

  const byJob = new Map();
  for (const run of jobs) {
    const key = `${run.filePath}\0${run.job}`;
    byJob.set(key, [...(byJob.get(key) ?? []), run]);
  }
  const evaluations = [...byJob.values()].map((runs) => {
    const commands = runs.flatMap(({ command }) =>
      command.split(/\r?\n/).map((value) => value.trim()),
    );
    const generate = commands.findIndex((command) => command === generateCommand);
    const types = commands.findIndex((command) => command === typesCommand);
    return { runs, generate, types };
  });
  const ordered = evaluations.find(({ generate, types }) => generate >= 0 && types > generate);
  const reversed = evaluations.find(({ generate, types }) => generate >= 0 && types >= 0);
  const anyGenerate = jobs.some(({ command }) =>
    command.split(/\r?\n/).some((line) => line.trim() === generateCommand),
  );
  const anyTypes = jobs.some(({ command }) =>
    command.split(/\r?\n/).some((line) => line.trim() === typesCommand),
  );
  return { ordered, reversed, anyGenerate, anyTypes, unsupported };
}
