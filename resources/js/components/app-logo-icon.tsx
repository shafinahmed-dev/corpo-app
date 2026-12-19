import { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            {...props}
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Corpo Logo"
        >
            <path
                fill="currentColor"
                d="M11 8 H53 A42 42 0 0 1 89.37 29 L68.16 41.25 A17.5 17.5 0 1 0 68.16 58.75 L89.37 71 A42 42 0 0 1 11 50 Z"
            />
        </svg>
    );
}