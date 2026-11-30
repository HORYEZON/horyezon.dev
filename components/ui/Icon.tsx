/**
 * components/ui/Icon.tsx — draws an icon stored by name (services, socials).
 *
 * The allowed names live in lib/icons.ts. An unknown name (e.g. a typo saved
 * before validation existed) falls back to a neutral icon instead of breaking.
 */
import {
  Box,
  Brain,
  Bot,
  Cloud,
  Code2,
  Database,
  Facebook,
  FileText,
  Gauge,
  Github,
  Globe,
  Instagram,
  Layers,
  Linkedin,
  Mail,
  Rocket,
  ServerCog,
  Shield,
  Sparkles,
  Terminal,
  Twitter,
  Workflow,
  Youtube,
  type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/lib/icons";

const ICONS: Record<IconName, LucideIcon> = {
  sparkles: Sparkles,
  layers: Layers,
  box: Box,
  "server-cog": ServerCog,
  bot: Bot,
  brain: Brain,
  code: Code2,
  database: Database,
  cloud: Cloud,
  shield: Shield,
  gauge: Gauge,
  rocket: Rocket,
  workflow: Workflow,
  terminal: Terminal,
  globe: Globe,
  "file-text": FileText,
  github: Github,
  linkedin: Linkedin,
  mail: Mail,
  x: Twitter,
  youtube: Youtube,
  facebook: Facebook,
  instagram: Instagram,
};

type IconProps = { name: string; size?: number; className?: string; strokeWidth?: number };

export function Icon({ name, size = 18, className, strokeWidth = 1.75 }: IconProps) {
  const Component = ICONS[name as IconName] ?? Sparkles;
  return <Component size={size} className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
