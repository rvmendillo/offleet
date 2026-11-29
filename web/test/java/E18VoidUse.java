import java.util.*;
// EXPECT: compile error
public class E18VoidUse {
    static void g() { } static void f() { int x = g(); }
    public static void main(String[] args) { }
}
