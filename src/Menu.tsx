import { IconHome, IconUser } from "@tabler/icons-react";
import type { FC, ReactNode } from "react";

export const Menu: FC = () => {
  return (
    <ul className="flex flex-col items-center gap-2">
      <MenuItem icon={<IconHome />} label="Dashboard" />
      <MenuItem icon={<IconUser />} label="Users" />
    </ul>
  );
};

export type MenuItemProps = { icon: ReactNode; label: string };

export const MenuItem: FC<MenuItemProps> = ({ icon, label }) => {
  return (
    <li className="w-full">
      <a
        className="hover:bg-white/10 flex items-center flex-col text-white text-xs p-1 rounded-sm  gap-1"
        href="#"
      >
        {icon}
        {label}
      </a>
    </li>
  );
};
