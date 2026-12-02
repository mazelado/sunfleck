import { Table, VisuallyHidden } from "@mantine/core";
import type { ReactNode } from "react";

/** A chart's numbers as a table: a caption, the column headings, and one row per slot. */
export interface ChartTableData {
  caption: string;
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
}

/** A chart's numbers for screen readers, hidden from view (the summary says them in short). */
export function ChartTable({ caption, head, rows }: ChartTableData) {
  return (
    <VisuallyHidden>
      <Table>
        <caption>{caption}</caption>
        <Table.Thead>
          <Table.Tr>
            {head.map((heading) => (
              <Table.Th key={heading}>{heading}</Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.key}>
              {row.cells.map((cell, index) => (
                <Table.Td key={index}>{cell}</Table.Td>
              ))}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </VisuallyHidden>
  );
}
