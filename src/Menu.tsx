import { IconHome, IconUser } from "@tabler/icons-react";
import type { FC, ReactNode } from "react";
import { Link } from "react-router-dom";

export const Menu: FC = () => {
  return (
    <ul className="flex flex-col items-center gap-2">
      <MenuItem icon={<IconHome />} label="Dashboard" to="/" />
      <MenuItem icon={<IconUser />} label="Users" to="/users" />
    </ul>
  );
};

export type MenuItemProps = { icon: ReactNode; label: string; to: string };

export const MenuItem: FC<MenuItemProps> = ({ icon, label, to }) => {
  return (
    <li className="w-full">
      <Link
        className="hover:bg-white/10 flex items-center flex-col text-white text-xs p-1 rounded-sm  gap-1"
        to={to}
      >
        {icon}
        {label}
      </Link>
    </li>
  );
};
