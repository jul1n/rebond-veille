// Icônes Lucide embarquées dans le site : version fixée dans package.json, seulement celles utilisées.
// Pour en ajouter une : l'importer ici sous son nom Lucide (« arrow-up » devient ArrowUp).
import { createIcons, ArrowDownNarrowWide, ArrowUpNarrowWide, ChevronLeft, ChevronRight, CircleCheck, Clock, CloudOff, ExternalLink, Eye, EyeOff, Inbox, Info, Moon, RotateCcw, Search, Settings, Store, Sun, X } from 'lucide';

const icons = { ArrowDownNarrowWide, ArrowUpNarrowWide, ChevronLeft, ChevronRight, CircleCheck, Clock, CloudOff, ExternalLink, Eye, EyeOff, Inbox, Info, Moon, RotateCcw, Search, Settings, Store, Sun, X };

window.lucide = { createIcons: () => createIcons({ icons }) };
