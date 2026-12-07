import { DollarSign, Database, BarChart, Rocket, FileText, Globe, ListTodo, Paintbrush } from 'lucide-react';
import { SuggestionButtonsClient } from './suggestion-buttons-client';
import { getAppName } from '@/lib/env';

interface SuggestionItem {
  id?: string;
  text: string;
}

interface SuggestionGroup {
  id?: string;
  label: string;
  icon: string;
  items: SuggestionItem[];
}

interface SuggestionButtonsProps {
  onSuggestionClick: (category: string, item: string) => void;
}

// Icon mapping for dynamic icon loading
const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  DollarSign,
  Database,
  BarChart,
  Rocket,
  FileText,
  Globe,
  ListTodo,
  Paintbrush,
  Search: FileText, // Fallback
  Heart: FileText, // Fallback
  Star: FileText, // Fallback
  MessageCircle: FileText // Fallback
};

const APP_NAME = getAppName();

// Default suggestion groups as fallback
const defaultSuggestionGroups: SuggestionGroup[] = [
  {
    label: "Pricing & Ownership",
    icon: "DollarSign",
    items: [
      { text: `How much does ${APP_NAME} cost?` },
      { text: "How many chatbots can I create?" },
      { text: "Do I own the code forever?" },
      { text: `Can I use ${APP_NAME} for client projects?` }
    ]
  },
  {
    label: "Technical Foundation",
    icon: "Database",
    items: [
      { text: `What vector database does ${APP_NAME} use?` },
      { text: `How does ${APP_NAME} parse documents?` },
      { text: `What AI models does ${APP_NAME} support?` },
      { text: "How fast is the vector search?" }
    ]
  },
  {
    label: `${APP_NAME} vs Others`,
    icon: "BarChart",
    items: [
      { text: `How does ${APP_NAME} compare to Chatbase?` },
      { text: `Why choose ${APP_NAME} over building from scratch?` },
      { text: `Who created ${APP_NAME}?` },
      { text: `What features does ${APP_NAME} have that competitors don't?` }
    ]
  },
  {
    label: "Key Features",
    icon: "Rocket",
    items: [
      { text: `How can I install ${APP_NAME}?` },
      { text: `How can I deploy ${APP_NAME} to Vercel?` },
      { text: `Does ${APP_NAME} support WhatsApp?` },
      { text: "Can I monetize chatbots with Stripe?" }
    ]
  }
];

export function SuggestionButtonsServer({ onSuggestionClick }: SuggestionButtonsProps) {
  // Load configuration from environment variable at build/request time
  let suggestionGroups = defaultSuggestionGroups;
  
  try {
    const suggestionGroupsJson = process.env.NEXT_PUBLIC_SUGGESTION_GROUPS || '';
    if (suggestionGroupsJson) {
      const config = JSON.parse(suggestionGroupsJson);
      if (config.groups && Array.isArray(config.groups)) {
        suggestionGroups = config.groups;
      }
    }
  } catch (error) {
    console.error('Error parsing suggestion groups:', error);
    // Fall back to default groups
  }

  // Transform icon strings to components
  const groupsWithIcons = suggestionGroups.map((group) => {
    const IconComponent = iconMap[group.icon] || FileText;
    return {
      ...group,
      iconComponent: <IconComponent className="h-5 w-5" />
    };
  });

  return (
    <SuggestionButtonsClient 
      suggestionGroups={groupsWithIcons} 
      onSuggestionClick={onSuggestionClick}
    />
  );
}
