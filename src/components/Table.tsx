import { type ReactNode } from "react";

interface TableProps {
  children: ReactNode;
}

export const Table = ({ children }: TableProps) => {
  return (
    <div className="overflow-x-auto shadow-md rounded-lg">
      <table className="min-w-full bg-white">{children}</table>
    </div>
  );
};

interface TableHeadProps {
  children: ReactNode;
}

export const TableHead = ({ children }: TableHeadProps) => {
  return (
    <thead className="bg-gray-100 border-b-2 border-gray-300">{children}</thead>
  );
};

interface TableBodyProps {
  children: ReactNode;
}

export const TableBody = ({ children }: TableBodyProps) => {
  return <tbody className="divide-y divide-gray-200">{children}</tbody>;
};

interface TableRowProps {
  children: ReactNode;
}

export const TableRow = ({ children }: TableRowProps) => {
  return <tr className="hover:bg-gray-50 transition-colors">{children}</tr>;
};

interface TableHeaderProps {
  children: ReactNode;
}

export const TableHeader = ({ children }: TableHeaderProps) => {
  return (
    <th className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
      {children}
    </th>
  );
};

interface TableCellProps {
  children: ReactNode;
  className?: string;
  colSpan?: number;
}

export const TableCell = ({
  children,
  colSpan,
  className = "",
}: TableCellProps) => {
  return (
    <td className={`px-6 py-4 text-sm ${className}`} colSpan={colSpan}>
      {children}
    </td>
  );
};
