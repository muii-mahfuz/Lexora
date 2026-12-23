# A modular monolith with tenancy enforced in the database

Proposed (GRILL-ANSWERS A41). One deployable NestJS backend with separate modules, as the team briefing recommends; microservices add deployment work the project does not need. Every tenant row carries its Organization, and foreign keys include it, so isolation does not rest on the UI or a remembered filter alone.
