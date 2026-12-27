export function core({ add }) {
  for (const name of ['records.js','chart.css'])
    add('next/table-core/' + name, '../table-core/' + name);
}
