# -*- coding: utf-8 -*-
"""
Генератор трехзвенной архитектуры фитнес-клуба для draw.io и PlantUML
"""
import xml.etree.ElementTree as ET
import xml.dom.minidom
import html

def build_drawio():
    mxfile = ET.Element('mxfile', host='app.diagrams.net', agent='Antigravity', version='24.0.0')
    diagram = ET.SubElement(mxfile, 'diagram', id='three_tier_architecture', name='Трехзвенная архитектура')
    mxGraphModel = ET.SubElement(diagram, 'mxGraphModel', 
                                dx='2000', dy='1500', grid='1', gridSize='10', 
                                guides='1', tooltips='1', connect='1', arrows='1', 
                                fold='1', page='1', pageScale='1', pageWidth='3600', 
                                pageHeight='2900', math='0', shadow='0')
    root = ET.SubElement(mxGraphModel, 'root')
    ET.SubElement(root, 'mxCell', id='0')
    ET.SubElement(root, 'mxCell', id='1', parent='0')

    # Helper for adding tier swimlanes
    def add_tier(tier_id, title, x, y, w, h, fill_col, stroke_col, title_col):
        style = (
            f"swimlane;startSize=36;fontSize=16;fontStyle=1;align=center;verticalAlign=top;"
            f"fillColor={fill_col};strokeColor={stroke_col};strokeWidth=2.5;swimlaneFillColor=#FFFFFF;"
            f"swimlaneLine=1;fontColor={title_col};rounded=1;arcSize=2;collapsible=0;whiteSpace=wrap;html=1;"
        )
        cell = ET.SubElement(root, 'mxCell', id=str(tier_id), value=title, style=style, vertex='1', parent='1')
        ET.SubElement(cell, 'mxGeometry', x=str(x), y=str(y), width=str(w), height=str(h), **{'as': 'geometry'})
        return cell

    # Helper for adding UML class
    def add_class(class_id, name, attrs, methods, x, y, w, h, fill_col, stroke_col):
        attr_text = "<br/>".join(attrs) if attrs else "&nbsp;"
        method_text = "<br/>".join(methods) if methods else "&nbsp;"
        
        # HTML label with class name, attributes and methods compartments
        val = (
            f"<div style='text-align: center; font-weight: bold; font-size: 13px; padding: 4px; background-color: {fill_col}; color: #111111;'>{name}</div>"
            f"<hr size='1' style='border: 0; border-top: 1px solid {stroke_col}; margin: 0;'/>"
            f"<div style='text-align: left; padding: 4px 6px; font-family: Consolas, monospace; font-size: 11px; line-height: 1.3;'>{attr_text}</div>"
            f"<hr size='1' style='border: 0; border-top: 1px solid {stroke_col}; margin: 0;'/>"
            f"<div style='text-align: left; padding: 4px 6px; font-family: Consolas, monospace; font-size: 11px; line-height: 1.3;'>{method_text}</div>"
        )
        
        style = (
            f"rounded=1;arcSize=3;whiteSpace=wrap;html=1;align=center;verticalAlign=top;"
            f"fillColor={fill_col};strokeColor={stroke_col};strokeWidth=1.5;overflow=hidden;"
            f"shadow=1;"
        )
        cell = ET.SubElement(root, 'mxCell', id=str(class_id), value=val, style=style, vertex='1', parent='1')
        ET.SubElement(cell, 'mxGeometry', x=str(x), y=str(y), width=str(w), height=str(h), **{'as': 'geometry'})
        return cell

    # Helper for adding edges
    edge_counter = [1000]
    def add_edge(source_id, target_id, label='', style=''):
        edge_counter[0] += 1
        eid = f"edge_{edge_counter[0]}"
        if not style:
            style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;strokeColor=#333333;strokeWidth=1.2;"
        cell = ET.SubElement(root, 'mxCell', id=eid, value=label, style=style, edge='1', parent='1', source=str(source_id), target=str(target_id))
        ET.SubElement(cell, 'mxGeometry', relative='1', **{'as': 'geometry'})
        return cell

    # -------------------------------------------------------------
    # 1. TIER 1: Presentation Tier (Уровень клиента)
    # -------------------------------------------------------------
    add_tier(
        "tier_client",
        "1. УРОВЕНЬ КЛИЕНТА (Presentation Tier / Web-браузеры, АРМ и Мобильные клиенты)",
        40, 40, 3440, 600,
        "#EBF3FA", "#4A90E2", "#1F4E79"
    )

    # Classes in Client Tier
    add_class(
        "User", "User",
        ["# email: String", "# phone: String", "# role: String"],
        ["+ login(username: String, password: String): boolean", "+ logout(): void", "+ updateProfile(): void"],
        1550, 90, 380, 140,
        "#F3E5F5", "#AB47BC"
    )

    add_class(
        "NetworkAdmin", "NetworkAdmin",
        ["- adminLevel: int"],
        [
            "+ fetchTrainerDetails(): void",
            "+ enterTrainerData(data: TrainerDTO): void",
            "+ publishTrainerToSite(trainerId: int): void",
            "+ submitSiteUpdate(pageId: int, data: ContentDTO): void",
            "+ showTrainerCreated(trainerId: int): void",
            "+ showContentPublished(): void"
        ],
        100, 270, 380, 200,
        "#FFE0B2", "#FB8C00"
    )

    add_class(
        "Trainer", "Trainer",
        ["# specialization: String", "# bio: String"],
        [
            "+ provideTrainerData(data: TrainerDTO): void",
            "+ provideWorkoutDetails(data: WorkoutDTO): void"
        ],
        780, 100, 360, 130,
        "#E8F5E9", "#43A047"
    )

    add_class(
        "GroupTrainer", "GroupTrainer",
        [],
        ["+ proposeGroupSchedule(): void"],
        570, 350, 320, 90,
        "#EDE7F6", "#7E57C2"
    )

    add_class(
        "PersonalTrainer", "PersonalTrainer",
        ["- hourlyRate: double"],
        ["+ confirmPersonalBooking(): boolean"],
        970, 350, 320, 100,
        "#FFEBEE", "#E53935"
    )

    add_class(
        "Client", "Client",
        ["- birthDate: String", "- contractSigned: boolean"],
        [
            "+ provideData(data: ClientDTO): void",
            "+ signContract(contractId: int): boolean",
            "+ makePayment(amount: double): void"
        ],
        1550, 330, 380, 140,
        "#E1F5FE", "#039BE5"
    )

    add_class(
        "ClubCashierAdmin", "ClubCashierAdmin",
        ["- cashierShiftId: int"],
        [
            "+ acceptRequest(): void",
            "+ requestClientData(): void",
            "+ enterClientData(data: ClientDTO): void",
            "+ handContractForSigning(clientId: int): void",
            "+ selectMembershipType(tariffId: int): void",
            "+ enablePayment(amount: double): void",
            "+ checkFreezeEligibility(membershipId: int): boolean",
            "+ enterFreezeReason(reason: String): void",
            "+ confirmFreeze(membershipId: int): void",
            "+ selectWorkout(workoutId: int): void",
            "+ checkAvailableSeats(workoutId: int): boolean",
            "+ confirmClientRegistration(savedClientId: int): void",
            "+ confirmRenewal(membershipId: int): void",
            "+ showSuccess(message: String): void",
            "+ showError(message: String): void"
        ],
        2400, 90, 460, 390,
        "#E8F5E9", "#43A047"
    )

    # -------------------------------------------------------------
    # 2. TIER 2: Application / Business Logic Tier (Уровень сервера)
    # -------------------------------------------------------------
    add_tier(
        "tier_server",
        "2. УРОВЕНЬ СЕРВЕРА (Application & Business Logic Tier / API, Сервисы, Интеграции и DTO)",
        40, 680, 3440, 1070,
        "#FFFDE7", "#FBC02D", "#825E00"
    )

    # DTOs across the top of Server Tier
    add_class(
        "ContentDTO", "ContentDTO",
        ["+ pageTitle: String", "+ bodyContent: String", "+ mediaUrls: String"],
        [],
        100, 730, 260, 100,
        "#E0F2F1", "#00897B"
    )

    add_class(
        "TrainerDTO", "TrainerDTO",
        ["+ fullName: String", "+ specialization: String", "+ phone: String"],
        [],
        430, 730, 260, 100,
        "#F3E5F5", "#8E24AA"
    )

    add_class(
        "UserDTO", "UserDTO",
        ["+ userId: int", "+ username: String", "+ role: String", "+ sessionToken: String"],
        [],
        760, 730, 260, 110,
        "#E1F5FE", "#0288D1"
    )

    add_class(
        "ClientDTO", "ClientDTO",
        ["+ fullName: String", "+ phone: String", "+ email: String", "+ birthDate: String"],
        [],
        1090, 730, 260, 110,
        "#E8F5E9", "#388E3C"
    )

    add_class(
        "WorkoutDTO", "WorkoutDTO",
        ["+ title: String", "+ trainerId: int", "+ hallId: int", "+ startTime: String", "+ maxCapacity: int"],
        [],
        1420, 730, 270, 125,
        "#E0F7FA", "#00ACC1"
    )

    add_class(
        "TariffDTO", "TariffDTO",
        ["+ tariffId: int", "+ title: String", "+ price: double", "+ durationDays: int"],
        [],
        1760, 730, 260, 110,
        "#EDE7F6", "#5E35B1"
    )

    add_class(
        "FreezeRequest", "FreezeRequest",
        ["+ membershipId: int", "+ startDate: String", "+ durationDays: int", "+ reason: String"],
        [],
        2090, 730, 270, 110,
        "#EDE7F6", "#3949AB"
    )

    add_class(
        "PaymentResult", "PaymentResult",
        ["+ status: String", "+ transactionId: String", "+ errorCode: String"],
        [],
        2430, 730, 260, 100,
        "#FFF8E1", "#FFA000"
    )

    # BaseService
    add_class(
        "BaseService", "BaseService",
        ["# logger: Object"],
        [
            "+ validateSession(token: String): boolean",
            "+ logAction(actionName: String, userId: int): void"
        ],
        1380, 920, 420, 110,
        "#FFF9C4", "#FBC02D"
    )

    # Business Services
    add_class(
        "SiteContentService", "SiteContentService",
        [],
        ["+ updateSiteContent(pageId: int, contentData: ContentDTO): String"],
        100, 1100, 360, 95,
        "#E0F7FA", "#00ACC1"
    )

    add_class(
        "PublicSiteService", "PublicSiteService",
        [],
        [
            "+ syncPublicData(contentData: ContentDTO): void",
            "+ displayNewTrainer(trainerId: int): void"
        ],
        100, 1280, 360, 100,
        "#FFE0B2", "#FB8C00"
    )

    add_class(
        "TrainerService", "TrainerService",
        [],
        [
            "+ createTrainerProfile(trainerData: TrainerDTO): int",
            "+ addTrainerToSite(trainerId: int): void"
        ],
        520, 1100, 370, 110,
        "#FFE0B2", "#FB8C00"
    )

    add_class(
        "AuthService", "AuthService",
        [],
        ["+ login(username: String, password: String): UserDTO"],
        950, 1100, 350, 95,
        "#E8EAF6", "#3F51B5"
    )

    add_class(
        "WorkoutService", "WorkoutService",
        [],
        ["+ manageWorkout(workoutData: WorkoutDTO, actionType: String): int"],
        1360, 1100, 380, 95,
        "#E0F7FA", "#00ACC1"
    )

    add_class(
        "BookingService", "BookingService",
        [],
        [
            "+ checkAvailableSeats(workoutId: int): boolean",
            "+ bookTrainingSlot(clientId: int, workoutId: int): int"
        ],
        1800, 1100, 380, 105,
        "#F3E5F5", "#8E24AA"
    )

    add_class(
        "FreezeService", "FreezeService",
        [],
        [
            "+ validateFreezeConditions(membershipId: int): boolean",
            "+ freezeMembership(membershipId: int, startDate: String, durationDays: int, reason: String): String"
        ],
        2240, 1100, 390, 110,
        "#FFEBEE", "#E53935"
    )

    add_class(
        "ClientService", "ClientService",
        [],
        ["+ registerClient(clientData: ClientDTO): int"],
        2690, 1100, 340, 95,
        "#E8F5E9", "#43A047"
    )

    add_class(
        "MembershipService", "MembershipService",
        [],
        ["+ renewMembership(clientId: int, tariffId: int, amount: double): boolean"],
        3070, 1100, 380, 95,
        "#E1F5FE", "#039BE5"
    )

    # PaymentGateway
    add_class(
        "PaymentGateway", "PaymentGateway",
        [],
        [
            "+ createPayment(orderId: int, amount: double, paymentMethod: String): PaymentResult",
            "- processTransaction(): void"
        ],
        3070, 1280, 380, 110,
        "#E0F7FA", "#00ACC1"
    )

    # -------------------------------------------------------------
    # 3. TIER 3: Data Tier (Уровень базы данных)
    # -------------------------------------------------------------
    add_tier(
        "tier_database",
        "3. УРОВЕНЬ БАЗЫ ДАННЫХ (Data Tier / Data Access Layer, ORM-сущности и Реляционная СУБД)",
        40, 1790, 3440, 1000,
        "#E8F5E9", "#43A047", "#1B5E20"
    )

    # BaseRepository
    add_class(
        "BaseRepository", "BaseRepository",
        ["# connectionString: String"],
        [
            "+ findById(id: int): Object",
            "+ save(entity: Object): int",
            "+ update(entity: Object): int",
            "+ delete(id: int): boolean"
        ],
        1380, 1840, 420, 130,
        "#E8F5E9", "#43A047"
    )

    # Repositories
    add_class(
        "ContentRepository", "ContentRepository",
        [],
        ["+ saveContent(pageId: int, updatedPayload: ContentDTO): String"],
        100, 2020, 360, 95,
        "#F3E5F5", "#8E24AA"
    )

    add_class(
        "TrainerRepository", "TrainerRepository",
        [],
        ["+ saveTrainer(trainer: Trainer): int"],
        520, 2020, 370, 95,
        "#FFEBEE", "#E53935"
    )

    add_class(
        "UserRepository", "UserRepository",
        [],
        ["+ findUserByCredentials(username: String, hashPassword: String): UserDTO"],
        950, 2020, 370, 95,
        "#EDE7F6", "#5C6BC0"
    )

    add_class(
        "WorkoutRepository", "WorkoutRepository",
        [],
        [
            "+ saveWorkoutSchedule(workoutEntity: WorkoutEntity): int",
            "+ updateWorkoutSchedule(workoutEntity: WorkoutEntity): void",
            "+ deleteWorkoutSchedule(workoutId: int): void"
        ],
        1380, 2020, 400, 115,
        "#E0F7FA", "#00ACC1"
    )

    add_class(
        "BookingRepository", "BookingRepository",
        [],
        [
            "+ getWorkoutAvailableCapacity(workoutId: int): int",
            "+ createBooking(clientId: int, workoutId: int): int",
            "+ decrementCapacity(workoutId: int): void"
        ],
        1840, 2020, 360, 115,
        "#E8F5E9", "#43A047"
    )

    add_class(
        "FreezeRepository", "FreezeRepository",
        [],
        [
            "+ isFreezeAllowed(membershipId: int): boolean",
            "+ applyMembershipFreeze(freezeRecord: FreezeRequest): String"
        ],
        2260, 2020, 380, 105,
        "#E8EAF6", "#3F51B5"
    )

    add_class(
        "ClientRepository", "ClientRepository",
        [],
        ["+ saveClient(client: Client): int"],
        2700, 2020, 330, 95,
        "#FFEBEE", "#E53935"
    )

    add_class(
        "MembershipRepository", "MembershipRepository",
        [],
        ["+ updateMembershipValidity(clientId: int, newEndDate: String): int"],
        3090, 2020, 360, 95,
        "#FFF9C4", "#FBC02D"
    )

    # Entities
    add_class(
        "ContentEntity", "ContentEntity",
        ["+ pageId: int", "+ pageTitle: String", "+ bodyContent: String", "+ status: String"],
        [],
        100, 2240, 360, 115,
        "#FFE0B2", "#FB8C00"
    )

    add_class(
        "WorkoutEntity", "WorkoutEntity",
        ["+ workoutId: int", "+ title: String", "+ trainerId: int", "+ startTime: String", "+ bookedCount: int"],
        [],
        1380, 2240, 400, 125,
        "#FFEBEE", "#E53935"
    )

    add_class(
        "BookingEntity", "BookingEntity",
        ["+ bookingId: int", "+ clientId: int", "+ workoutId: int", "+ status: String"],
        [],
        1840, 2240, 360, 115,
        "#E8F5E9", "#43A047"
    )

    add_class(
        "MembershipEntity", "MembershipEntity",
        ["+ membershipId: int", "+ clientId: int", "+ tariffId: int", "+ endDate: String", "+ status: String"],
        [],
        3090, 2240, 360, 125,
        "#FFEBEE", "#E53935"
    )

    # Relational Database Engine block
    db_style = (
        "shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=15;"
        "fillColor=#E8F5E9;strokeColor=#2E7D32;strokeWidth=2;fontSize=13;fontStyle=1;align=center;"
        "spacingTop=20;shadow=1;"
    )
    db_val = (
        "<b>Реляционная СУБД (PostgreSQL 14+ / SQLite 3)</b><br/>"
        "<span style='font-size: 11px; font-weight: normal;'>"
        "26 таблиц: users, client_profiles, family_relations, roles, clubs, rooms, facilities, memberships, "
        "membership_tariffs, membership_freezes, workouts, workout_sessions, bookings, waitlists, payments, site_news...<br/>"
        "Контроль целостности: FK constraints, UNIQUE, CHECK (booked_count &lt;= capacity), триггеры пересчета мест</span>"
    )
    db_cell = ET.SubElement(root, 'mxCell', id='db_storage', value=db_val, style=db_style, vertex='1', parent='1')
    ET.SubElement(db_cell, 'mxGeometry', x='100', y='2450', width='3350', height='140', **{'as': 'geometry'})

    # -------------------------------------------------------------
    # CONNECTORS (EDGES)
    # -------------------------------------------------------------
    # Generalization (Inheritance) styles
    inherit_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=block;endFill=0;strokeWidth=2;strokeColor=#424242;"
    service_inherit_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=block;endFill=0;strokeWidth=1.5;strokeColor=#B78103;"
    repo_inherit_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=block;endFill=0;strokeWidth=1.5;strokeColor=#2E7D32;"
    call_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeWidth=1.5;strokeColor=#1565C0;fontSize=10;fontColor=#0D47A1;"
    db_call_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;strokeWidth=1.5;strokeColor=#2E7D32;fontSize=10;fontColor=#1B5E20;"
    storage_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=diamondThin;endFill=1;strokeWidth=1.5;strokeColor=#C2185B;fontSize=10;fontColor=#880E4F;"
    dashed_style = "edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;endArrow=classic;dashed=1;strokeWidth=1.2;strokeColor=#616161;fontSize=10;fontColor=#424242;"

    # 1. Client Tier Generalizations
    add_edge("NetworkAdmin", "User", "наследует", inherit_style)
    add_edge("Trainer", "User", "наследует", inherit_style)
    add_edge("GroupTrainer", "Trainer", "наследует", inherit_style)
    add_edge("PersonalTrainer", "Trainer", "наследует", inherit_style)
    add_edge("Client", "User", "наследует", inherit_style)
    add_edge("ClubCashierAdmin", "User", "наследует", inherit_style)
    add_edge("Client", "ClubCashierAdmin", "передает данные", dashed_style)

    # 2. Server Services Generalization to BaseService
    add_edge("SiteContentService", "BaseService", "наследует", service_inherit_style)
    add_edge("TrainerService", "BaseService", "наследует", service_inherit_style)
    add_edge("AuthService", "BaseService", "наследует", service_inherit_style)
    add_edge("WorkoutService", "BaseService", "наследует", service_inherit_style)
    add_edge("BookingService", "BaseService", "наследует", service_inherit_style)
    add_edge("FreezeService", "BaseService", "наследует", service_inherit_style)
    add_edge("ClientService", "BaseService", "наследует", service_inherit_style)
    add_edge("MembershipService", "BaseService", "наследует", service_inherit_style)

    # 3. Inter-Tier Calls: Client Tier -> Server Tier
    add_edge("User", "AuthService", "login()", call_style)
    add_edge("NetworkAdmin", "TrainerService", "createTrainerProfile()", call_style)
    add_edge("NetworkAdmin", "SiteContentService", "updateSiteContent()", call_style)
    add_edge("ClubCashierAdmin", "ClientService", "registerClient()", call_style)
    add_edge("ClubCashierAdmin", "MembershipService", "renewMembership()", call_style)
    add_edge("ClubCashierAdmin", "FreezeService", "freezeMembership()", call_style)
    add_edge("ClubCashierAdmin", "BookingService", "bookTrainingSlot()", call_style)
    add_edge("ClubCashierAdmin", "WorkoutService", "manageWorkout()", call_style)
    add_edge("Client", "BookingService", "bookTrainingSlot()", call_style)

    # 4. Server Tier Internal Connections
    add_edge("MembershipService", "PaymentGateway", "createPayment()", call_style)
    add_edge("PaymentGateway", "PaymentResult", "возвращает", storage_style)
    add_edge("MembershipService", "TariffDTO", "использует", storage_style)
    add_edge("SiteContentService", "PublicSiteService", "syncPublicData()", call_style)
    add_edge("TrainerService", "PublicSiteService", "displayNewTrainer()", call_style)

    # 5. Database Repositories Generalization to BaseRepository
    add_edge("ContentRepository", "BaseRepository", "наследует", repo_inherit_style)
    add_edge("TrainerRepository", "BaseRepository", "наследует", repo_inherit_style)
    add_edge("UserRepository", "BaseRepository", "наследует", repo_inherit_style)
    add_edge("WorkoutRepository", "BaseRepository", "наследует", repo_inherit_style)
    add_edge("BookingRepository", "BaseRepository", "наследует", repo_inherit_style)
    add_edge("FreezeRepository", "BaseRepository", "наследует", repo_inherit_style)
    add_edge("ClientRepository", "BaseRepository", "наследует", repo_inherit_style)
    add_edge("MembershipRepository", "BaseRepository", "наследует", repo_inherit_style)

    # 6. Inter-Tier Calls: Server Services -> Database Repositories
    add_edge("SiteContentService", "ContentRepository", "saveContent()", db_call_style)
    add_edge("TrainerService", "TrainerRepository", "saveTrainer()", db_call_style)
    add_edge("AuthService", "UserRepository", "findUserByCredentials()", db_call_style)
    add_edge("WorkoutService", "WorkoutRepository", "saveWorkoutSchedule()", db_call_style)
    add_edge("BookingService", "BookingRepository", "createBooking()", db_call_style)
    add_edge("FreezeService", "FreezeRepository", "applyMembershipFreeze()", db_call_style)
    add_edge("ClientService", "ClientRepository", "saveClient()", db_call_style)
    add_edge("MembershipService", "MembershipRepository", "updateMembershipValidity()", db_call_style)

    # 7. Repositories -> Entities / Storage ("хранит")
    add_edge("ContentRepository", "ContentEntity", "хранит", storage_style)
    add_edge("WorkoutRepository", "WorkoutEntity", "хранит", storage_style)
    add_edge("BookingRepository", "BookingEntity", "хранит", storage_style)
    add_edge("FreezeRepository", "FreezeRequest", "хранит", storage_style)
    add_edge("MembershipRepository", "MembershipEntity", "хранит", storage_style)
    add_edge("UserRepository", "UserDTO", "возвращает", dashed_style)

    # 8. Data Layer -> RDBMS Storage
    add_edge("ContentEntity", "db_storage", "SQL INSERT/UPDATE", db_call_style)
    add_edge("WorkoutEntity", "db_storage", "SQL INSERT/UPDATE", db_call_style)
    add_edge("BookingEntity", "db_storage", "SQL INSERT/UPDATE", db_call_style)
    add_edge("MembershipEntity", "db_storage", "SQL INSERT/UPDATE", db_call_style)

    return ET.tostring(mxfile, encoding='utf-8').decode('utf-8')

def build_plantuml():
    puml = """@startuml ThreeTierArchitecture
!theme plain
skinparam roundCorner 8
skinparam shadowing true
skinparam defaultFontName "Segoe UI"
skinparam packageFontSize 14
skinparam packageFontStyle bold
skinparam classFontSize 11
skinparam classAttributeIconSize 0
skinparam linetype ortho

' ==============================================================
' 1. УРОВЕНЬ КЛИЕНТА (Presentation Tier / Client)
' ==============================================================
package "1. УРОВЕНЬ КЛИЕНТА (Presentation Tier / Client)" as ClientTier #EBF3FA {
    class User #F3E5F5 {
        # email: String
        # phone: String
        # role: String
        --
        + login(username: String, password: String): boolean
        + logout(): void
        + updateProfile(): void
    }

    class Client #E1F5FE {
        - birthDate: String
        - contractSigned: boolean
        --
        + provideData(data: ClientDTO): void
        + signContract(contractId: int): boolean
        + makePayment(amount: double): void
    }

    class NetworkAdmin #FFE0B2 {
        - adminLevel: int
        --
        + fetchTrainerDetails(): void
        + enterTrainerData(data: TrainerDTO): void
        + publishTrainerToSite(trainerId: int): void
        + submitSiteUpdate(pageId: int, data: ContentDTO): void
        + showTrainerCreated(trainerId: int): void
        + showContentPublished(): void
    }

    class Trainer #E8F5E9 {
        # specialization: String
        # bio: String
        --
        + provideTrainerData(data: TrainerDTO): void
        + provideWorkoutDetails(data: WorkoutDTO): void
    }

    class GroupTrainer #EDE7F6 {
        --
        + proposeGroupSchedule(): void
    }

    class PersonalTrainer #FFEBEE {
        - hourlyRate: double
        --
        + confirmPersonalBooking(): boolean
    }

    class ClubCashierAdmin #E8F5E9 {
        - cashierShiftId: int
        --
        + acceptRequest(): void
        + requestClientData(): void
        + enterClientData(data: ClientDTO): void
        + handContractForSigning(clientId: int): void
        + selectMembershipType(tariffId: int): void
        + enablePayment(amount: double): void
        + checkFreezeEligibility(membershipId: int): boolean
        + enterFreezeReason(reason: String): void
        + confirmFreeze(membershipId: int): void
        + selectWorkout(workoutId: int): void
        + checkAvailableSeats(workoutId: int): boolean
        + confirmClientRegistration(savedClientId: int): void
        + confirmRenewal(membershipId: int): void
        + showSuccess(message: String): void
        + showError(message: String): void
    }

    NetworkAdmin -up-|> User : наследует
    Trainer -up-|> User : наследует
    GroupTrainer -up-|> Trainer : наследует
    PersonalTrainer -up-|> Trainer : наследует
    Client -up-|> User : наследует
    ClubCashierAdmin -up-|> User : наследует
    Client ..> ClubCashierAdmin : передает данные
}

' ==============================================================
' 2. УРОВЕНЬ СЕРВЕРА (Application & Business Logic Tier)
' ==============================================================
package "2. УРОВЕНЬ СЕРВЕРА (Application & Business Logic Tier)" as ServerTier #FFFDE7 {
    package "DTO (Data Transfer Objects)" as DTO_Group #FFF9C4 {
        class ContentDTO #E0F2F1 {
            + pageTitle: String
            + bodyContent: String
            + mediaUrls: String
        }
        class TrainerDTO #F3E5F5 {
            + fullName: String
            + specialization: String
            + phone: String
        }
        class UserDTO #E1F5FE {
            + userId: int
            + username: String
            + role: String
            + sessionToken: String
        }
        class ClientDTO #E8F5E9 {
            + fullName: String
            + phone: String
            + email: String
            + birthDate: String
        }
        class WorkoutDTO #E0F7FA {
            + title: String
            + trainerId: int
            + hallId: int
            + startTime: String
            + maxCapacity: int
        }
        class TariffDTO #EDE7F6 {
            + tariffId: int
            + title: String
            + price: double
            + durationDays: int
        }
        class FreezeRequest #EDE7F6 {
            + membershipId: int
            + startDate: String
            + durationDays: int
            + reason: String
        }
        class PaymentResult #FFF8E1 {
            + status: String
            + transactionId: String
            + errorCode: String
        }
    }

    class BaseService #FFF9C4 {
        # logger: Object
        --
        + validateSession(token: String): boolean
        + logAction(actionName: String, userId: int): void
    }

    class SiteContentService #E0F7FA {
        --
        + updateSiteContent(pageId: int, contentData: ContentDTO): String
    }

    class PublicSiteService #FFE0B2 {
        --
        + syncPublicData(contentData: ContentDTO): void
        + displayNewTrainer(trainerId: int): void
    }

    class TrainerService #FFE0B2 {
        --
        + createTrainerProfile(trainerData: TrainerDTO): int
        + addTrainerToSite(trainerId: int): void
    }

    class AuthService #E8EAF6 {
        --
        + login(username: String, password: String): UserDTO
    }

    class WorkoutService #E0F7FA {
        --
        + manageWorkout(workoutData: WorkoutDTO, actionType: String): int
    }

    class BookingService #F3E5F5 {
        --
        + checkAvailableSeats(workoutId: int): boolean
        + bookTrainingSlot(clientId: int, workoutId: int): int
    }

    class FreezeService #FFEBEE {
        --
        + validateFreezeConditions(membershipId: int): boolean
        + freezeMembership(membershipId: int, startDate: String, durationDays: int, reason: String): String
    }

    class ClientService #E8F5E9 {
        --
        + registerClient(clientData: ClientDTO): int
    }

    class MembershipService #E1F5FE {
        --
        + renewMembership(clientId: int, tariffId: int, amount: double): boolean
    }

    class PaymentGateway #E0F7FA {
        --
        + createPayment(orderId: int, amount: double, paymentMethod: String): PaymentResult
        - processTransaction(): void
    }

    SiteContentService -up-|> BaseService : наследует
    TrainerService -up-|> BaseService : наследует
    AuthService -up-|> BaseService : наследует
    WorkoutService -up-|> BaseService : наследует
    BookingService -up-|> BaseService : наследует
    FreezeService -up-|> BaseService : наследует
    ClientService -up-|> BaseService : наследует
    MembershipService -up-|> BaseService : наследует

    MembershipService --> PaymentGateway : createPayment()
    PaymentGateway *--> PaymentResult : возвращает
    MembershipService *--> TariffDTO : использует
    TrainerService --> PublicSiteService : displayNewTrainer()
    SiteContentService --> PublicSiteService : syncPublicData()
}

' ==============================================================
' 3. УРОВЕНЬ БАЗЫ ДАННЫХ (Data Tier / Database & Storage)
' ==============================================================
package "3. УРОВЕНЬ БАЗЫ ДАННЫХ (Data Tier / Database & Storage)" as DatabaseTier #E8F5E9 {
    class BaseRepository #E8F5E9 {
        # connectionString: String
        --
        + findById(id: int): Object
        + save(entity: Object): int
        + update(entity: Object): int
        + delete(id: int): boolean
    }

    class ContentRepository #F3E5F5 {
        --
        + saveContent(pageId: int, updatedPayload: ContentDTO): String
    }

    class TrainerRepository #FFEBEE {
        --
        + saveTrainer(trainer: Trainer): int
    }

    class UserRepository #EDE7F6 {
        --
        + findUserByCredentials(username: String, hashPassword: String): UserDTO
    }

    class WorkoutRepository #E0F7FA {
        --
        + saveWorkoutSchedule(workoutEntity: WorkoutEntity): int
        + updateWorkoutSchedule(workoutEntity: WorkoutEntity): void
        + deleteWorkoutSchedule(workoutId: int): void
    }

    class BookingRepository #E8F5E9 {
        --
        + getWorkoutAvailableCapacity(workoutId: int): int
        + createBooking(clientId: int, workoutId: int): int
        + decrementCapacity(workoutId: int): void
    }

    class FreezeRepository #E8EAF6 {
        --
        + isFreezeAllowed(membershipId: int): boolean
        + applyMembershipFreeze(freezeRecord: FreezeRequest): String
    }

    class ClientRepository #FFEBEE {
        --
        + saveClient(client: Client): int
    }

    class MembershipRepository #FFF9C4 {
        --
        + updateMembershipValidity(clientId: int, newEndDate: String): int
    }

    class ContentEntity #FFE0B2 {
        + pageId: int
        + pageTitle: String
        + bodyContent: String
        + status: String
    }

    class WorkoutEntity #FFEBEE {
        + workoutId: int
        + title: String
        + trainerId: int
        + startTime: String
        + bookedCount: int
    }

    class BookingEntity #E8F5E9 {
        + bookingId: int
        + clientId: int
        + workoutId: int
        + status: String
    }

    class MembershipEntity #FFEBEE {
        + membershipId: int
        + clientId: int
        + tariffId: int
        + endDate: String
        + status: String
    }

    database "PostgreSQL 14+ / SQLite 3\\n(26 таблиц: users, clubs, memberships, workout_sessions, bookings...)" as RDBMS #C8E6C9

    ContentRepository -up-|> BaseRepository : наследует
    TrainerRepository -up-|> BaseRepository : наследует
    UserRepository -up-|> BaseRepository : наследует
    WorkoutRepository -up-|> BaseRepository : наследует
    BookingRepository -up-|> BaseRepository : наследует
    FreezeRepository -up-|> BaseRepository : наследует
    ClientRepository -up-|> BaseRepository : наследует
    MembershipRepository -up-|> BaseRepository : наследует

    ContentRepository *--> ContentEntity : хранит
    WorkoutRepository *--> WorkoutEntity : хранит
    BookingRepository *--> BookingEntity : хранит
    FreezeRepository *--> FreezeRequest : хранит
    MembershipRepository *--> MembershipEntity : хранит
    UserRepository ..> UserDTO : возвращает

    ContentEntity --> RDBMS
    WorkoutEntity --> RDBMS
    BookingEntity --> RDBMS
    MembershipEntity --> RDBMS
}

' ==============================================================
' МЕЖУРОВНЕВЫЕ СВЯЗИ (Inter-Tier Connections)
' ==============================================================
' Клиент -> Сервер
User --> AuthService : login()
NetworkAdmin --> TrainerService : createTrainerProfile()
NetworkAdmin --> SiteContentService : updateSiteContent()
Client --> BookingService : bookTrainingSlot()
ClubCashierAdmin --> ClientService : registerClient()
ClubCashierAdmin --> MembershipService : renewMembership()
ClubCashierAdmin --> FreezeService : freezeMembership()
ClubCashierAdmin --> BookingService : bookTrainingSlot()
ClubCashierAdmin --> WorkoutService : manageWorkout()

' Сервер -> База данных
SiteContentService --> ContentRepository : saveContent()
TrainerService --> TrainerRepository : saveTrainer()
AuthService --> UserRepository : findUserByCredentials()
WorkoutService --> WorkoutRepository : saveWorkoutSchedule()
BookingService --> BookingRepository : createBooking()
FreezeService --> FreezeRepository : applyMembershipFreeze()
ClientService --> ClientRepository : saveClient()
MembershipService --> MembershipRepository : updateMembershipValidity()

@enduml
"""
    return puml

if __name__ == "__main__":
    xml_content = build_drawio()
    with open("docs/three_tier_architecture.drawio", "w", encoding="utf-8") as f:
        f.write(xml_content)
    print("Saved docs/three_tier_architecture.drawio")

    puml_content = build_plantuml()
    with open("docs/three_tier_architecture.puml", "w", encoding="utf-8") as f:
        f.write(puml_content)
    print("Saved docs/three_tier_architecture.puml")
