import {
  Award, BookOpen, Bot, BrainCircuit, BriefcaseBusiness, Building2, CalendarDays, ChartNoAxesColumnIncreasing, ChartNoAxesCombined, CircleCheck, Code, Compass, Cpu,
  FileText, FolderKanban, Globe, GraduationCap, Handshake, Landmark, Lightbulb, MessagesSquare, Network, Puzzle, Rocket, School, Search, Send, ShieldCheck, Sparkles,
  Target, TrendingUp, UserRound, UserRoundSearch, Users, Wrench, type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/lib/landing/schema";

/** The icons an admin can put on the landing page's cards. */
export const SITE_ICONS: Record<IconName, LucideIcon> = {
  graduation: GraduationCap, school: School, briefcase: BriefcaseBusiness, network: Network, sparkles: Sparkles, rocket: Rocket, handshake: Handshake,
  search: UserRoundSearch, trend: TrendingUp, cpu: Cpu, brain: BrainCircuit, code: Code, chat: MessagesSquare, puzzle: Puzzle, folder: FolderKanban,
  users: Users, award: Award, target: Target, globe: Globe, building: Building2, idea: Lightbulb, shield: ShieldCheck, book: BookOpen, calendar: CalendarDays,
  landmark: Landmark, compass: Compass, robot: Bot, insights: ChartNoAxesCombined, document: FileText, tools: Wrench, person: UserRound, magnifier: Search,
  check: CircleCheck, send: Send, chart: ChartNoAxesColumnIncreasing,
};
