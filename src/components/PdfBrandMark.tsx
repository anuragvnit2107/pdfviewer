import React from 'react';

export interface AppLogoProps {
  className?: string;
}

// Compact static logo (used in modals / headers)
export const AppLogo: React.FC<AppLogoProps> = ({ className = 'h-6 w-6' }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="158 -28 1088 1088"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="evPageGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#FF001B" />
        <stop offset="48%" stopColor="#FF2B00" />
        <stop offset="100%" stopColor="#FF8500" />
      </linearGradient>
      <linearGradient id="evFoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#D50000" />
        <stop offset="100%" stopColor="#FF3500" />
      </linearGradient>
    </defs>

    <path
      d="M 355,37 H 653 L 955,331 V 575 H 535 C 468,575 417,628 417,696 V 995 H 355 C 279,995 217,934 217,858 V 177 C 217,100 279,37 355,37 Z"
      fill="url(#evPageGrad)"
    />
    <path
      d="M 653,37 L 955,331 H 708 C 677,331 653,307 653,276 Z"
      fill="url(#evFoldGrad)"
    />
    <g
      fillRule="evenodd"
      className="fill-[#05052F] dark:fill-[#f4f4ff] [html[data-theme=ember].dark_&]:fill-[#fff5f0] [html[data-theme=emerald].dark_&]:fill-[#ecfdf5]"
    >
      <path d="M 532,646 H 605 C 674,646 715,688 715,752 C 715,817 670,856 605,856 H 567 V 916 C 567,937 553,952 533,952 C 513,952 499,937 499,916 V 680 C 499,659 511,646 532,646 Z M 567,705 V 798 H 600 C 628,798 645,780 645,752 C 645,724 628,705 600,705 Z" />
      <path d="M 789,646 H 851 C 920,646 964,692 964,759 V 837 C 964,906 921,951 852,951 H 789 C 769,951 755,937 755,917 V 681 C 755,660 769,646 789,646 Z M 823,705 V 890 H 849 C 878,890 894,871 894,839 V 758 C 894,724 878,705 849,705 Z" />
      <path d="M 1047,646 H 1154 C 1173,646 1187,659 1187,676 C 1187,693 1173,705 1154,705 H 1081 V 768 H 1142 C 1162,768 1177,780 1177,798 C 1177,815 1162,827 1142,827 H 1081 V 916 C 1081,937 1067,952 1047,952 C 1027,952 1012,937 1012,916 V 681 C 1012,659 1027,646 1047,646 Z" />
    </g>
  </svg>
);

// Animated hero logo (used on the empty screen)
export const AnimatedPdfLogo: React.FC<AppLogoProps> = ({
  className = 'w-[min(68vw,280px)] h-auto',
}) => (
  <svg
    className={`ev-logo-svg overflow-visible ${className}`}
    viewBox="0 0 1408 1024"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="PDF logo"
  >
    <defs>
      <linearGradient id="evAnimPageGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#FF001B" className="ev-grad-stop-a" />
        <stop offset="48%" stopColor="#FF2B00" />
        <stop offset="100%" stopColor="#FF8500" className="ev-grad-stop-b" />
      </linearGradient>

      <linearGradient id="evAnimFoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#D50000" />
        <stop offset="100%" stopColor="#FF3500" />
      </linearGradient>
    </defs>

    {/* DOCUMENT */}
    <g className="ev-logo-document">
      <path
        d="M355 37 H653 L955 331 V575 H535 C468 575 417 628 417 696 V995 H355 C279 995 217 934 217 858 V177 C217 100 279 37 355 37 Z"
        fill="url(#evAnimPageGrad)"
      />

      {/* FOLDED CORNER */}
      <path
        className="ev-logo-fold"
        d="M653 37 L955 331 H708 C677 331 653 307 653 276 Z"
        fill="url(#evAnimFoldGrad)"
      />
    </g>

    {/* PDF TEXT */}
    <g
      fillRule="evenodd"
      className="fill-[#05052F] dark:fill-[#f4f4ff] [html[data-theme=ember].dark_&]:fill-[#fff5f0] [html[data-theme=emerald].dark_&]:fill-[#ecfdf5]"
    >
      {/* P */}
      <path
        className="ev-logo-letter"
        d="M532 646 H605 C674 646 715 688 715 752 C715 817 670 856 605 856 H567 V916 C567 937 553 952 533 952 C513 952 499 937 499 916 V680 C499 659 511 646 532 646 Z M567 705 V798 H600 C628 798 645 780 645 752 C645 724 628 705 600 705 Z"
      />

      {/* D */}
      <path
        className="ev-logo-letter"
        d="M789 646 H851 C920 646 964 692 964 759 V837 C964 906 921 951 852 951 H789 C769 951 755 937 755 917 V681 C755 660 769 646 789 646 Z M823 705 V890 H849 C878 890 894 871 894 839 V758 C894 724 878 705 849 705 Z"
      />

      {/* F */}
      <path
        className="ev-logo-letter"
        d="M1047 646 H1154 C1173 646 1187 659 1187 676 C1187 693 1173 705 1154 705 H1081 V768 H1142 C1162 768 1177 780 1177 798 C1177 815 1162 827 1142 827 H1081 V916 C1081 937 1067 952 1047 952 C1027 952 1012 937 1012 916 V681 C1012 659 1027 646 1047 646 Z"
      />
    </g>
  </svg>
);

// Backward-compatible wrapper alias
export const PdfBrandMark: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) =>
  size === 'lg' ? <AnimatedPdfLogo /> : <AppLogo className="h-6 w-6" />;
